import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { S3Client } from '@aws-sdk/client-s3';
import { getStore, type Store } from '@netlify/blobs';
import { BadRequestException, Injectable, NotFoundException, PayloadTooLargeException } from '@nestjs/common';
import { jwtVerify, SignJWT } from 'jose';
import { InjectEnv } from '../config/config.module.js';
import type { Env } from '../config/env.js';

export interface UploadTarget {
  url: string;
  method: 'PUT';
  headers: Record<string, string>;
  /** When set, a larger file is sent in parts of at most this size (see receiveUploadPart). */
  partBytes?: number;
}

const UPLOAD_TTL_SECONDS = 15 * 60;
/**
 * Netlify Functions take at most about 4.5 MB of file data per request, so
 * on Netlify the browser sends photos in parts of this size.
 */
const UPLOAD_PART_BYTES = 3 * 1024 * 1024;

interface BlobMetadata {
  size?: number;
  contentType?: string;
}

interface S3 {
  sdk: typeof import('@aws-sdk/client-s3');
  client: S3Client;
  getSignedUrl: typeof import('@aws-sdk/s3-request-presigner').getSignedUrl;
}

/**
 * Stores originals privately and resized copies publicly. In production the
 * driver is S3 (served through CloudFront); on Netlify files go to Netlify
 * Blobs; in development they go to disk. With disk and Blobs, uploads and
 * public files pass through the API.
 */
@Injectable()
export class StorageService {
  private s3Loading?: Promise<S3>;
  private readonly key: Uint8Array;
  readonly root: string;

  constructor(@InjectEnv() private readonly env: Env) {
    this.key = new TextEncoder().encode(`${env.JWT_SECRET}:storage`);
    this.root = path.resolve(env.STORAGE_LOCAL_DIR);
  }

  /**
   * The S3 client, loaded on first use: the other drivers never load the SDK,
   * which Netlify leaves out of functions.
   */
  private s3(): Promise<S3> | undefined {
    if (this.env.STORAGE_DRIVER !== 's3') return undefined;
    this.s3Loading ??= Promise.all([import('@aws-sdk/client-s3'), import('@aws-sdk/s3-request-presigner')]).then(([sdk, presigner]) => ({
      sdk,
      client: new sdk.S3Client({
        region: this.env.S3_REGION,
        ...(this.env.S3_ENDPOINT ? { endpoint: this.env.S3_ENDPOINT, forcePathStyle: true } : {}),
      }),
      getSignedUrl: presigner.getSignedUrl,
    }));
    return this.s3Loading;
  }

  get driver(): 'local' | 's3' | 'blobs' {
    return this.env.STORAGE_DRIVER;
  }

  /** Opened for each use: Netlify provides the Blobs access for the request that is running. */
  private get blobs(): Store | undefined {
    if (this.env.STORAGE_DRIVER !== 'blobs') return undefined;
    return getStore({ name: 'amara-media', consistency: 'strong' });
  }

  async uploadTarget(key: string, contentType: string, maxBytes: number): Promise<UploadTarget> {
    const s3 = await this.s3();
    if (s3) {
      const url = await s3.getSignedUrl(
        s3.client,
        new s3.sdk.PutObjectCommand({ Bucket: this.env.S3_BUCKET, Key: key, ContentType: contentType }),
        { expiresIn: UPLOAD_TTL_SECONDS },
      );
      return { url, method: 'PUT', headers: { 'Content-Type': contentType } };
    }
    const token = await new SignJWT({ key, contentType, maxBytes })
      .setProtectedHeader({ alg: 'HS256' })
      .setExpirationTime(`${UPLOAD_TTL_SECONDS}s`)
      .sign(this.key);
    return {
      url: `${this.env.BASE_PATH}/api/storage/upload/${token}`,
      method: 'PUT',
      headers: { 'Content-Type': contentType },
      ...(this.env.STORAGE_DRIVER === 'blobs' ? { partBytes: UPLOAD_PART_BYTES } : {}),
    };
  }

  async readUploadToken(token: string): Promise<{ key: string; contentType: string; maxBytes: number }> {
    try {
      const { payload } = await jwtVerify(token, this.key, { algorithms: ['HS256'] });
      return { key: String(payload.key), contentType: String(payload.contentType), maxBytes: Number(payload.maxBytes) };
    } catch {
      throw new BadRequestException('This upload link has expired. Please try again.');
    }
  }

  /** Disk and Blobs: receives an upload streamed to the API. */
  async receiveUpload(key: string, body: Readable, maxBytes: number): Promise<number> {
    const blobs = this.blobs;
    if (blobs) {
      const chunks: Buffer[] = [];
      let received = 0;
      for await (const chunk of body as AsyncIterable<Buffer>) {
        received += chunk.length;
        if (received > maxBytes) throw new PayloadTooLargeException('The file is larger than allowed');
        chunks.push(chunk);
      }
      const data = Buffer.concat(chunks);
      await blobs.set(key, new Uint8Array(data).buffer, { metadata: { size: data.length } satisfies BlobMetadata });
      return data.length;
    }
    const file = this.localPath(key);
    await mkdir(path.dirname(file), { recursive: true });
    let received = 0;
    const limiter = new Transform({
      transform(chunk: Buffer, _enc, done) {
        received += chunk.length;
        if (received > maxBytes) done(new PayloadTooLargeException('The file is larger than allowed'));
        else done(null, chunk);
      },
    });
    await pipeline(body, limiter, createWriteStream(file));
    return received;
  }

  /**
   * Disk and Blobs: receives part `part` (from 0) of an upload sent in
   * `parts` parts, one after another. The last part joins them into the file.
   */
  async receiveUploadPart(
    target: { key: string; contentType: string; maxBytes: number },
    body: Readable,
    part: number,
    parts: number,
  ): Promise<number> {
    if (part >= parts || parts > Math.ceil(target.maxBytes / UPLOAD_PART_BYTES)) {
      throw new BadRequestException('Invalid upload part');
    }
    const partKey = (i: number) => `${target.key}.part-${i}`;
    const received = await this.receiveUpload(partKey(part), body, UPLOAD_PART_BYTES);
    if (part < parts - 1) return received;

    const chunks: Buffer[] = [];
    for (let i = 0; i < parts; i++) {
      try {
        chunks.push(await this.read(partKey(i)));
      } catch {
        throw new BadRequestException('Part of the upload did not arrive. Please try again.');
      }
    }
    const data = Buffer.concat(chunks);
    if (data.length > target.maxBytes) throw new PayloadTooLargeException('The file is larger than allowed');
    await this.write(target.key, data, target.contentType);
    for (let i = 0; i < parts; i++) await this.discard(partKey(i));
    return data.length;
  }

  /** Disk and Blobs: removes a file, if it is there. */
  private async discard(key: string): Promise<void> {
    const blobs = this.blobs;
    if (blobs) await blobs.delete(key);
    else await rm(this.localPath(key), { force: true });
  }

  async size(key: string): Promise<number | null> {
    const blobs = this.blobs;
    if (blobs) {
      const found = await blobs.getMetadata(key);
      return found ? Number((found.metadata as BlobMetadata).size ?? 0) : null;
    }
    const s3 = await this.s3();
    if (s3) {
      try {
        const head = await s3.client.send(new s3.sdk.HeadObjectCommand({ Bucket: this.env.S3_BUCKET, Key: key }));
        return head.ContentLength ?? 0;
      } catch {
        return null;
      }
    }
    try {
      return (await stat(this.localPath(key))).size;
    } catch {
      return null;
    }
  }

  async read(key: string): Promise<Buffer> {
    const blobs = this.blobs;
    if (blobs) {
      const data = await blobs.get(key, { type: 'arrayBuffer' });
      if (!data) throw new NotFoundException();
      return Buffer.from(data);
    }
    const s3 = await this.s3();
    if (s3) {
      const object = await s3.client.send(new s3.sdk.GetObjectCommand({ Bucket: this.env.S3_BUCKET, Key: key }));
      return Buffer.from(await object.Body!.transformToByteArray());
    }
    return readFile(this.localPath(key));
  }

  async write(key: string, data: Buffer, contentType: string): Promise<void> {
    const blobs = this.blobs;
    if (blobs) {
      await blobs.set(key, new Uint8Array(data).buffer, { metadata: { size: data.length, contentType } satisfies BlobMetadata });
      return;
    }
    const s3 = await this.s3();
    if (s3) {
      await s3.client.send(
        new s3.sdk.PutObjectCommand({
          Bucket: this.env.S3_BUCKET,
          Key: key,
          Body: data,
          ContentType: contentType,
          CacheControl: 'public, max-age=31536000, immutable',
        }),
      );
      return;
    }
    const file = this.localPath(key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, data);
  }

  /** Public URL for a key under public/. */
  publicUrl(key: string): string {
    if (this.env.STORAGE_DRIVER === 's3') {
      const base = this.env.MEDIA_PUBLIC_URL ?? `https://${this.env.S3_BUCKET}.s3.${this.env.S3_REGION}.amazonaws.com`;
      return `${base.replace(/\/$/, '')}/${key}`;
    }
    return `${this.env.BASE_PATH}/api/storage/files/${key}`;
  }

  /** Disk and Blobs: a readable stream for a public file. */
  async openPublic(key: string): Promise<Readable> {
    if (!key.startsWith('public/')) throw new NotFoundException();
    if (this.blobs) return Readable.from(await this.read(key));
    return createReadStream(this.localPath(key));
  }

  localPath(key: string): string {
    const resolved = path.resolve(this.root, key);
    if (!resolved.startsWith(this.root + path.sep)) throw new BadRequestException('Invalid file key');
    return resolved;
  }
}

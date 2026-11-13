import { createHash } from 'node:crypto';
import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import sharp, { type Metadata } from 'sharp';
import { InjectDb, type Db } from '../db/db.module.js';
import { media, persons } from '../db/schema.js';
import type { SessionUser } from '../common/session.js';
import { StorageService, type UploadTarget } from './storage.service.js';

export const MAX_PHOTO_BYTES = 25 * 1024 * 1024;
const PHOTO_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/gif': 'gif',
  'image/tiff': 'tif',
};
const SIZES = { thumb: 320, medium: 960, large: 1920 } as const;

export interface PhotoView {
  id: string;
  caption: string | null;
  takenYear: number | null;
  width: number | null;
  height: number | null;
  thumbUrl: string;
  mediumUrl: string;
  largeUrl: string;
  createdAt: string;
}

@Injectable()
export class MediaService {
  constructor(
    @InjectDb() private readonly db: Db,
    private readonly storage: StorageService,
  ) {}

  async requestUpload(
    personId: string,
    user: SessionUser,
    input: { contentType: string; bytes: number; caption?: string; takenYear?: number },
  ): Promise<{ mediaId: string; upload: UploadTarget }> {
    await this.assertCanEdit(personId, user);
    const ext = PHOTO_TYPES[input.contentType];
    if (!ext) {
      throw new BadRequestException('Please upload a JPEG, PNG or WebP photo. iPhone HEIC photos can be shared as JPEG.');
    }
    if (input.bytes > MAX_PHOTO_BYTES) throw new BadRequestException('Photos can be up to 25 MB');
    const [row] = await this.db
      .insert(media)
      .values({
        personId,
        uploadedByUserId: user.id,
        kind: 'photo',
        storageKey: 'pending',
        contentType: input.contentType,
        bytes: input.bytes,
        caption: input.caption ?? null,
        takenYear: input.takenYear ?? null,
        status: 'pending_upload',
      })
      .returning({ id: media.id });
    const storageKey = `originals/${personId}/${row!.id}.${ext}`;
    await this.db.update(media).set({ storageKey }).where(eq(media.id, row!.id));
    return { mediaId: row!.id, upload: await this.storage.uploadTarget(storageKey, input.contentType, MAX_PHOTO_BYTES) };
  }

  /** Called after the browser has uploaded the original: checks it and makes web sizes. */
  async complete(mediaId: string, user: SessionUser, options: { setAsPortrait?: boolean } = {}): Promise<PhotoView> {
    const row = await this.db.query.media.findFirst({ where: eq(media.id, mediaId) });
    if (!row) throw new NotFoundException('Photo not found');
    await this.assertCanEdit(row.personId, user);
    if (row.status === 'published') return this.toView(row);

    const size = await this.storage.size(row.storageKey);
    if (size === null) throw new BadRequestException('The upload did not arrive. Please try again.');
    const original = await this.storage.read(row.storageKey);

    let meta: Metadata;
    try {
      meta = await sharp(original).metadata();
    } catch {
      throw new BadRequestException('That file is not a photo we can read');
    }
    const variants: Record<string, { key: string; width: number; height: number }> = {};
    for (const [name, max] of Object.entries(SIZES)) {
      const { data, info } = await sharp(original)
        .rotate()
        .resize({ width: max, height: max, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer({ resolveWithObject: true });
      const key = `public/${row.personId}/${row.id}/${name}.webp`;
      await this.storage.write(key, data, 'image/webp');
      variants[name] = { key, width: info.width, height: info.height };
    }
    const rotated = (meta.orientation ?? 1) >= 5;
    const [updated] = await this.db
      .update(media)
      .set({
        status: 'published',
        bytes: size,
        width: rotated ? meta.height : meta.width,
        height: rotated ? meta.width : meta.height,
        variants,
        sha256: createHash('sha256').update(original).digest('hex'),
      })
      .where(eq(media.id, row.id))
      .returning();

    const person = await this.db.query.persons.findFirst({ where: eq(persons.id, row.personId) });
    if (options.setAsPortrait || !person?.portraitMediaId) {
      await this.db.update(persons).set({ portraitMediaId: row.id }).where(eq(persons.id, row.personId));
    }
    return this.toView(updated!);
  }

  async listPhotos(personId: string): Promise<PhotoView[]> {
    const rows = await this.db
      .select()
      .from(media)
      .where(and(eq(media.personId, personId), eq(media.status, 'published'), eq(media.kind, 'photo')))
      .orderBy(asc(media.takenYear), desc(media.createdAt));
    return rows.map((r) => this.toView(r));
  }

  async photosByIds(ids: (string | null | undefined)[]): Promise<Map<string, PhotoView>> {
    const wanted = [...new Set(ids.filter((v): v is string => Boolean(v)))];
    if (wanted.length === 0) return new Map();
    const rows = await this.db
      .select()
      .from(media)
      .where(and(inArray(media.id, wanted), eq(media.status, 'published')));
    return new Map(rows.map((r) => [r.id, this.toView(r)]));
  }

  async update(mediaId: string, user: SessionUser, input: { caption?: string | null; takenYear?: number | null; isPortrait?: true }) {
    const row = await this.db.query.media.findFirst({ where: eq(media.id, mediaId) });
    if (!row || row.status === 'removed') throw new NotFoundException('Photo not found');
    await this.assertCanEdit(row.personId, user);
    const { isPortrait, ...fields } = input;
    if (isPortrait) {
      if (row.status !== 'published') throw new BadRequestException('Only a published photo can be the portrait');
      await this.db.update(persons).set({ portraitMediaId: row.id }).where(eq(persons.id, row.personId));
    }
    if (Object.keys(fields).length === 0) return this.toView(row);
    const [updated] = await this.db.update(media).set(fields).where(eq(media.id, mediaId)).returning();
    return this.toView(updated!);
  }

  async remove(mediaId: string, user: SessionUser): Promise<void> {
    const row = await this.db.query.media.findFirst({ where: eq(media.id, mediaId) });
    if (!row) throw new NotFoundException('Photo not found');
    await this.assertCanEdit(row.personId, user);
    // Kept in storage for the archive; hidden from the memorial.
    await this.db.update(media).set({ status: 'removed' }).where(eq(media.id, mediaId));
    await this.db
      .update(persons)
      .set({ portraitMediaId: null })
      .where(and(eq(persons.id, row.personId), eq(persons.portraitMediaId, mediaId)));
  }

  toView(row: typeof media.$inferSelect): PhotoView {
    const v = row.variants ?? {};
    const url = (name: string) => (v[name] ? this.storage.publicUrl(v[name].key) : '');
    return {
      id: row.id,
      caption: row.caption,
      takenYear: row.takenYear,
      width: row.width,
      height: row.height,
      thumbUrl: url('thumb'),
      mediumUrl: url('medium'),
      largeUrl: url('large'),
      createdAt: row.createdAt.toISOString(),
    };
  }

  private async assertCanEdit(personId: string, user: SessionUser): Promise<void> {
    const person = await this.db.query.persons.findFirst({
      where: eq(persons.id, personId),
      columns: { ownerUserId: true },
    });
    if (!person) throw new NotFoundException('Memorial not found');
    if (person.ownerUserId !== user.id && user.role !== 'admin') {
      throw new ForbiddenException('Only the family who manages this memorial can add photos');
    }
  }
}

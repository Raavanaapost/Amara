import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { z } from 'zod';
import { SkipCsrf } from '../auth/csrf.guard.js';
import { uuid } from '../common/schemas.js';
import { CurrentUser, SignedInGuard, type AppRequest, type SessionUser } from '../common/session.js';
import { MediaService } from './media.service.js';
import { StorageService } from './storage.service.js';

const uploadSchema = z.object({
  contentType: z.string().max(100),
  bytes: z.number().int().positive(),
  caption: z.string().trim().max(500).optional(),
  takenYear: z.number().int().min(1800).max(2100).optional(),
});
const completeSchema = z.object({ setAsPortrait: z.boolean().optional() });
/** Set when the browser sends a file in parts (see StorageService.receiveUploadPart). */
const partSchema = z.object({
  part: z.coerce.number().int().min(0).optional(),
  parts: z.coerce.number().int().min(1).optional(),
});
const updateSchema = z.object({
  caption: z.string().trim().max(500).nullable().optional(),
  takenYear: z.number().int().min(1800).max(2100).nullable().optional(),
  /** Makes this photo the memorial's portrait. */
  isPortrait: z.literal(true).optional(),
});

@Controller()
export class MediaController {
  constructor(
    private readonly media: MediaService,
    private readonly storage: StorageService,
  ) {}

  @Get('memorials/:personId/photos')
  async list(@Param('personId', { schema: uuid }) personId: string) {
    return { photos: await this.media.listPhotos(personId) };
  }

  @Post('memorials/:personId/photos/uploads')
  @UseGuards(SignedInGuard)
  requestUpload(
    @Param('personId', { schema: uuid }) personId: string,
    @Body({ schema: uploadSchema }) body: z.infer<typeof uploadSchema>,
    @CurrentUser() user: SessionUser,
  ) {
    return this.media.requestUpload(personId, user, body);
  }

  @Post('photos/:id/complete')
  @UseGuards(SignedInGuard)
  complete(
    @Param('id', { schema: uuid }) id: string,
    @Body({ schema: completeSchema }) body: z.infer<typeof completeSchema>,
    @CurrentUser() user: SessionUser,
  ) {
    return this.media.complete(id, user, body);
  }

  @Patch('photos/:id')
  @UseGuards(SignedInGuard)
  update(
    @Param('id', { schema: uuid }) id: string,
    @Body({ schema: updateSchema }) body: z.infer<typeof updateSchema>,
    @CurrentUser() user: SessionUser,
  ) {
    return this.media.update(id, user, body);
  }

  @Delete('photos/:id')
  @HttpCode(204)
  @UseGuards(SignedInGuard)
  async remove(@Param('id', { schema: uuid }) id: string, @CurrentUser() user: SessionUser) {
    await this.media.remove(id, user);
  }

  /** Disk and Blobs storage: receives uploads authorised by a signed, short-lived token. */
  @Put('storage/upload/:token')
  @SkipCsrf()
  async receive(
    @Param('token') token: string,
    @Query({ schema: partSchema }) query: z.infer<typeof partSchema>,
    @Req() req: AppRequest,
  ) {
    if (this.storage.driver === 's3') throw new NotFoundException();
    const target = await this.storage.readUploadToken(token);
    const bytes =
      query.parts === undefined
        ? await this.storage.receiveUpload(target.key, req, target.maxBytes)
        : await this.storage.receiveUploadPart(target, req, query.part ?? 0, query.parts);
    return { ok: true, bytes };
  }

  /** Disk and Blobs storage: serves resized public images. */
  @Get('storage/files/*key')
  async serve(@Param('key') key: string | string[], @Res() res: Response) {
    if (this.storage.driver === 's3') throw new NotFoundException();
    const path = Array.isArray(key) ? key.join('/') : key;
    const stream = await this.storage.openPublic(path);
    stream.on('error', () => {
      if (!res.headersSent) res.status(404).end();
    });
    res.setHeader('Content-Type', 'image/webp');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    stream.pipe(res);
  }
}

import { Injectable, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Response } from 'express';
import { SESSION_COOKIE, type AppRequest } from '../common/session.js';
import { AuthService } from './auth.service.js';

/** Reads the session cookie (or a Bearer token) and attaches the user to the request. */
@Injectable()
export class SessionMiddleware implements NestMiddleware {
  constructor(private readonly auth: AuthService) {}

  async use(req: AppRequest, _res: Response, next: NextFunction): Promise<void> {
    const header = req.headers.authorization;
    const token =
      (req.cookies as Record<string, string> | undefined)?.[SESSION_COOKIE] ??
      (header?.startsWith('Bearer ') ? header.slice(7) : undefined);
    if (token) req.user = await this.auth.readToken(token);
    next();
  }
}

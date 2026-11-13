import { ForbiddenException, Injectable, SetMetadata, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AppRequest } from '../common/session.js';

const SKIP_CSRF = 'amara:skip-csrf';
/** For endpoints called by other servers (payment webhooks) or with their own signed token. */
export const SkipCsrf = () => SetMetadata(SKIP_CSRF, true);

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Browsers cannot add custom headers to cross-site form posts without a CORS
 * preflight, which this API never grants, so requiring one blocks CSRF.
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest<AppRequest>();
    if (SAFE.has(req.method)) return true;
    if (this.reflector.getAllAndOverride<boolean>(SKIP_CSRF, [ctx.getHandler(), ctx.getClass()])) return true;
    if (req.headers['x-requested-with']) return true;
    throw new ForbiddenException('Missing X-Requested-With header');
  }
}

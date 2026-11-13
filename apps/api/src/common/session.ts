import {
  createParamDecorator,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';

export interface SessionUser {
  id: string;
  email: string;
  displayName: string;
  role: 'member' | 'admin';
}

export type AppRequest = Request & { user?: SessionUser; rawBody?: Buffer };

export const SESSION_COOKIE = 'amara_session';

/** The signed-in user, or undefined for visitors. */
export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): SessionUser | undefined => ctx.switchToHttp().getRequest<AppRequest>().user,
);

@Injectable()
export class SignedInGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    if (!ctx.switchToHttp().getRequest<AppRequest>().user) {
      throw new UnauthorizedException('Please sign in first');
    }
    return true;
  }
}

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const user = ctx.switchToHttp().getRequest<AppRequest>().user;
    if (!user) throw new UnauthorizedException('Please sign in first');
    if (user.role !== 'admin') throw new ForbiddenException('Only Amara staff can do this');
    return true;
  }
}

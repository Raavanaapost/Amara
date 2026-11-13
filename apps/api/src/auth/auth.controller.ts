import { Body, Controller, Get, HttpCode, Post, Res, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { Response } from 'express';
import { z } from 'zod';
import { InjectEnv } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { email } from '../common/schemas.js';
import { CurrentUser, SESSION_COOKIE, type SessionUser } from '../common/session.js';
import { AuthService } from './auth.service.js';

const signUpSchema = z.object({
  email,
  password: z.string().min(8, 'Use at least 8 characters').max(200),
  displayName: z.string().trim().min(2).max(80),
});
const signInSchema = z.object({ email, password: z.string().min(1).max(200) });

@Controller('auth')
@UseGuards(ThrottlerGuard)
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    @InjectEnv() private readonly env: Env,
  ) {}

  @Post('signup')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async signUp(
    @Body({ schema: signUpSchema }) body: z.infer<typeof signUpSchema>,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.auth.signUp(body);
    await this.setCookie(res, user);
    return { user };
  }

  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async signIn(
    @Body({ schema: signInSchema }) body: z.infer<typeof signInSchema>,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.auth.signIn(body.email, body.password);
    await this.setCookie(res, user);
    return { user };
  }

  @Post('logout')
  @HttpCode(200)
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(SESSION_COOKIE, { path: this.env.BASE_PATH || '/' });
    return { ok: true };
  }

  @Get('me')
  me(@CurrentUser() user: SessionUser | undefined) {
    return { user: user ?? null };
  }

  private async setCookie(res: Response, user: SessionUser): Promise<void> {
    res.cookie(SESSION_COOKIE, await this.auth.issueToken(user), {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.env.COOKIE_SECURE,
      path: this.env.BASE_PATH || '/',
      maxAge: this.auth.sessionMaxAgeMs,
    });
  }
}

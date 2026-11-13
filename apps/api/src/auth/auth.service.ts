import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';
import { eq } from 'drizzle-orm';
import { jwtVerify, SignJWT } from 'jose';
import { InjectEnv } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { InjectDb, type Db } from '../db/db.module.js';
import { users } from '../db/schema.js';
import type { SessionUser } from '../common/session.js';

const SESSION_DAYS = 30;
// OWASP minimum for argon2id: 19 MiB memory, 2 iterations, 1 lane.
const ARGON = { memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

@Injectable()
export class AuthService {
  private readonly key: Uint8Array;

  constructor(
    @InjectDb() private readonly db: Db,
    @InjectEnv() private readonly env: Env,
  ) {
    this.key = new TextEncoder().encode(env.JWT_SECRET);
  }

  get sessionMaxAgeMs(): number {
    return SESSION_DAYS * 86_400_000;
  }

  async signUp(input: { email: string; password: string; displayName: string }): Promise<SessionUser> {
    const existing = await this.db.query.users.findFirst({ where: eq(users.email, input.email) });
    if (existing) throw new ConflictException('An account with this email already exists. Please sign in.');
    const role = this.env.ADMIN_EMAILS.includes(input.email) ? 'admin' : 'member';
    const [user] = await this.db
      .insert(users)
      .values({
        email: input.email,
        displayName: input.displayName,
        passwordHash: await hash(input.password, ARGON),
        role,
      })
      .returning();
    return toSessionUser(user!);
  }

  async signIn(email: string, password: string): Promise<SessionUser> {
    const user = await this.db.query.users.findFirst({ where: eq(users.email, email) });
    const ok = user?.passwordHash ? await verify(user.passwordHash, password) : false;
    if (!user || !ok) throw new UnauthorizedException('That email and password do not match');
    return toSessionUser(user);
  }

  async issueToken(user: SessionUser): Promise<string> {
    return new SignJWT({ email: user.email, name: user.displayName, role: user.role })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(user.id)
      .setIssuedAt()
      .setExpirationTime(`${SESSION_DAYS}d`)
      .sign(this.key);
  }

  async readToken(token: string): Promise<SessionUser | undefined> {
    try {
      const { payload } = await jwtVerify(token, this.key, { algorithms: ['HS256'] });
      if (!payload.sub) return undefined;
      return {
        id: payload.sub,
        email: String(payload.email),
        displayName: String(payload.name),
        role: payload.role === 'admin' ? 'admin' : 'member',
      };
    } catch {
      return undefined;
    }
  }
}

function toSessionUser(user: typeof users.$inferSelect): SessionUser {
  return { id: user.id, email: user.email, displayName: user.displayName, role: user.role };
}

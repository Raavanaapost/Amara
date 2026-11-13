import { z } from 'zod';

const DEV_JWT_SECRET = 'dev-only-secret-change-me-dev-only-secret';
const DEV_ENCRYPTION_KEY = 'ZGV2LW9ubHkta2V5LWNoYW5nZS1tZS0zMi1ieXRlcyE=';

const bool = z
  .enum(['true', 'false', '1', '0'])
  .transform((v) => v === 'true' || v === '1');

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().default('postgres://amara:amara@localhost:5432/amara'),
  /** Public address of the website, used in emails and payment redirects. */
  APP_URL: z.url().default('http://localhost:3000'),
  /** Path the site is served under, such as /temp/amara, when it does not have its own domain. */
  BASE_PATH: z
    .string()
    .regex(/^(\/[\w.-]+)*$/, 'must start with / and not end with /')
    .default(''),
  DB_POOL_MAX: z.coerce.number().int().positive().default(10),
  JWT_SECRET: z.string().min(32).default(DEV_JWT_SECRET),
  COOKIE_SECURE: bool.default(false),
  /** 32-byte key, base64, used to encrypt the private cause-of-death note. */
  ENCRYPTION_KEY: z.string().default(DEV_ENCRYPTION_KEY),
  ADMIN_EMAILS: z
    .string()
    .default('')
    .transform((v) =>
      v
        .split(',')
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean),
    ),

  STORAGE_DRIVER: z.enum(['local', 's3', 'blobs']).default('local'),
  STORAGE_LOCAL_DIR: z.string().default('./storage'),
  S3_BUCKET: z.string().optional(),
  S3_REGION: z.string().default('ap-south-1'),
  S3_ENDPOINT: z.string().optional(),
  /** Base URL that serves stored files (CloudFront distribution in production). */
  MEDIA_PUBLIC_URL: z.string().optional(),

  MAIL_TRANSPORT: z.enum(['log', 'smtp']).default('log'),
  SMTP_URL: z.string().optional(),
  MAIL_FROM: z.string().default('Amara <remember@amara.local>'),

  PAYMENTS_PROVIDER: z.enum(['demo', 'stripe']).default('demo'),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),

  /** Daily reminder run, cron syntax in UTC. */
  REMINDERS_CRON: z.string().default('0 2 * * *'),
  REMINDERS_ENABLED: bool.default(true),
});

export type Env = z.infer<typeof envSchema>;

let envFileRead = false;

/** Reads ./.env once, if there is one. Variables already set in the shell win. */
function readEnvFile(): void {
  if (envFileRead) return;
  envFileRead = true;
  try {
    process.loadEnvFile();
  } catch {
    // No .env file: use the environment as it is.
  }
}

/** A blank setting such as `JWT_SECRET=` in .env means "not set", so its default applies. */
function withoutBlanks(source: Record<string, string | undefined>): Record<string, string> {
  return Object.fromEntries(Object.entries(source).filter((e): e is [string, string] => e[1] !== undefined && e[1].trim() !== ''));
}

export function loadEnv(source?: Record<string, string | undefined>): Env {
  if (!source) readEnvFile();
  const parsed = envSchema.safeParse(withoutBlanks(source ?? process.env));
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment: ${issues}`);
  }
  const env = parsed.data;
  if (env.NODE_ENV === 'production') {
    if (env.JWT_SECRET === DEV_JWT_SECRET) throw new Error('Set JWT_SECRET in production');
    if (env.ENCRYPTION_KEY === DEV_ENCRYPTION_KEY) throw new Error('Set ENCRYPTION_KEY in production');
    if (env.STORAGE_DRIVER === 's3' && !env.S3_BUCKET) throw new Error('Set S3_BUCKET when STORAGE_DRIVER=s3');
    if (env.PAYMENTS_PROVIDER === 'stripe' && (!env.STRIPE_SECRET_KEY || !env.STRIPE_WEBHOOK_SECRET)) {
      throw new Error('Set STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET when PAYMENTS_PROVIDER=stripe');
    }
  }
  return env;
}

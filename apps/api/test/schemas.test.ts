import { describe, expect, it } from 'vitest';
import { createMemorialSchema } from '../src/memorials/memorial.schemas.js';
import { civilDate, fromStoredDate, partialDate, toStoredDate } from '../src/common/schemas.js';

describe('dates', () => {
  it('accepts a year, a month or a full date', () => {
    for (const v of ['1938', '1938-04', '1938-04-12', '2024-02-29']) expect(partialDate.safeParse(v).success).toBe(true);
  });

  it('refuses dates that do not exist', () => {
    for (const v of ['2021-02-29', '2021-13', '2021-04-31', '1938-00']) expect(partialDate.safeParse(v).success).toBe(false);
    expect(civilDate.safeParse('2023-02-29').success).toBe(false);
    expect(civilDate.safeParse('2024-02-29').success).toBe(true);
  });

  it('stores partial dates with their precision and reads them back', () => {
    expect(toStoredDate('1938')).toEqual({ date: '1938-01-01', precision: 'year' });
    expect(toStoredDate('1938-04')).toEqual({ date: '1938-04-01', precision: 'month' });
    expect(fromStoredDate('1938-04-01', 'month')).toBe('1938-04');
    expect(fromStoredDate('1938-01-01', 'year')).toBe('1938');
  });
});

describe('a new memorial', () => {
  const base = { fullName: 'Ponnammah Rasiah', deathDate: '2019-06-03' };

  it('needs only a name and a date of passing', () => {
    expect(createMemorialSchema.safeParse(base).success).toBe(true);
  });

  it('refuses a birth after the death', () => {
    const r = createMemorialSchema.safeParse({ ...base, birthDate: '2020' });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(['birthDate']);
  });

  it('records a cause of death only with the family’s consent', () => {
    const cause = { category: 'heart_disease', visibility: 'private' };
    expect(createMemorialSchema.safeParse({ ...base, causeOfDeath: cause }).success).toBe(false);
    expect(createMemorialSchema.safeParse({ ...base, causeOfDeath: { ...cause, consent: true } }).success).toBe(true);
  });
});

describe('settings', () => {
  it('treat blank lines in .env as not set', async () => {
    const { loadEnv } = await import('../src/config/env.js');
    const env = loadEnv({ JWT_SECRET: '', ENCRYPTION_KEY: ' ', PORT: '4100', S3_BUCKET: '' });
    expect(env.JWT_SECRET.length).toBeGreaterThanOrEqual(32);
    expect(env.PORT).toBe(4100);
    expect(env.S3_BUCKET).toBeUndefined();
  });

  it('refuse to run in production with the development secrets', async () => {
    const { loadEnv } = await import('../src/config/env.js');
    expect(() => loadEnv({ NODE_ENV: 'production' })).toThrow(/JWT_SECRET/);
  });
});

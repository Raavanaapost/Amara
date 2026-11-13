import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { bookingReference, decryptField, encryptField } from '../src/common/crypto.js';

describe('private fields', () => {
  const key = randomBytes(32).toString('base64');

  it('encrypt and decrypt back', () => {
    const sealed = encryptField('Heart attack at home', key);
    expect(sealed).not.toContain('Heart');
    expect(decryptField(sealed, key)).toBe('Heart attack at home');
  });

  it('cannot be read with another key', () => {
    const sealed = encryptField('private', key);
    expect(() => decryptField(sealed, randomBytes(32).toString('base64'))).toThrow();
  });

  it('refuse a key of the wrong size', () => {
    expect(() => encryptField('x', randomBytes(16).toString('base64'))).toThrow(/32 bytes/);
  });
});

describe('booking references', () => {
  it('are short and avoid look-alike letters', () => {
    const ref = bookingReference();
    expect(ref).toMatch(/^AMR-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  });
});

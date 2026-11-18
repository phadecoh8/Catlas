import {
  describe, expect, it,
} from 'vitest';
import {
  hashPassword, randomToken, verifyPassword,
} from '../utils/password.js';

const PLAIN = 'correct horse battery staple';
const PASSWORD_TEST_TIMEOUT = 20_000;

describe('password hashing', () => {
  it(
    'never stores the plain password',
    async () => {
      const hash = await hashPassword(PLAIN);

      expect(hash).not.toBe(PLAIN);
      expect(hash.startsWith('$2')).toBe(true);
    },
    PASSWORD_TEST_TIMEOUT,
  );

  it(
    'accepts the correct password',
    async () => {
      const hash = await hashPassword(PLAIN);

      await expect(verifyPassword(PLAIN, hash)).resolves.toBe(true);
    },
    PASSWORD_TEST_TIMEOUT,
  );

  it(
    'rejects a wrong password',
    async () => {
      const hash = await hashPassword(PLAIN);

      await expect(
        verifyPassword('wrong password', hash),
      ).resolves.toBe(false);
    },
    PASSWORD_TEST_TIMEOUT,
  );

  it(
    'salts each hash, so two hashes differ',
    async () => {
      const first = await hashPassword(PLAIN);
      const second = await hashPassword(PLAIN);

      expect(first).not.toBe(second);
      await expect(verifyPassword(PLAIN, second)).resolves.toBe(true);
    },
    PASSWORD_TEST_TIMEOUT,
  );
});

describe('randomToken', () => {
  it('returns 64 hexadecimal characters by default', () => {
    expect(randomToken()).toMatch(/^[0-9a-f]{64}$/);
  });

  it('uses two characters per requested byte', () => {
    expect(randomToken(8)).toMatch(/^[0-9a-f]{16}$/);
  });

  it('does not repeat a token', () => {
    const tokens = new Set(
      Array.from(
        {
          length: 50,
        },
        () => randomToken(),
      ),
    );

    expect(tokens.size).toBe(50);
  });
});

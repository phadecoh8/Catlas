import {
  SignJWT,
} from 'jose';
import {
  afterEach, beforeEach, describe, expect, it,
} from 'vitest';
import {
  ApiError,
} from '../utils/errors.js';
import {
  signAccessToken, signRefreshToken, verifyAccessToken,
} from '../utils/tokens.js';

const SECRET = 'catlas-test-secret-that-is-long-enough-to-use';
const CLAIMS = {
  userId: 'user-1',
  schoolId: 'school-1',
  role: 'student',
};

function encodeSecret(): Uint8Array {
  return new TextEncoder().encode(SECRET);
}

function nowInSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

beforeEach(() => {
  process.env.JWT_ACCESS_SECRET = SECRET;
});

afterEach(() => {
  delete process.env.JWT_ACCESS_SECRET;
});

describe('access tokens', () => {
  it('round trips the claims it was given', async () => {
    const token = await signAccessToken(CLAIMS);

    await expect(verifyAccessToken(token)).resolves.toEqual(CLAIMS);
  });

  it('rejects a tampered signature', async () => {
    const token = await signAccessToken(CLAIMS);
    const parts = token.split('.');
    const tampered = `${parts[0]}.${parts[1]}.${'a'.repeat(43)}`;

    await expect(verifyAccessToken(tampered)).rejects.toThrow();
  });

  it('rejects a token signed with another secret', async () => {
    process.env.JWT_ACCESS_SECRET =
      'a-different-secret-that-is-also-long-enough';

    const token = await signAccessToken(CLAIMS);

    process.env.JWT_ACCESS_SECRET = SECRET;

    await expect(verifyAccessToken(token)).rejects.toThrow();
  });

  it('rejects an expired token', async () => {
    const issued = nowInSeconds() - 120;
    const expired = await new SignJWT({
      schoolId: 'school-1',
      role: 'student',
    })
      .setProtectedHeader({
        alg: 'HS256',
      })
      .setSubject('user-1')
      .setIssuedAt(issued)
      .setExpirationTime(issued + 60)
      .sign(encodeSecret());

    await expect(verifyAccessToken(expired)).rejects.toThrow();
  });

  it('rejects a token that is missing the school claim', async () => {
    const incomplete = await new SignJWT({
      role: 'student',
    })
      .setProtectedHeader({
        alg: 'HS256',
      })
      .setSubject('user-1')
      .setIssuedAt()
      .setExpirationTime('15m')
      .sign(encodeSecret());

    await expect(verifyAccessToken(incomplete)).rejects.toBeInstanceOf(
      ApiError,
    );
  });

  it('refuses a refresh token where an access token belongs', async () => {
    const refreshToken = await signRefreshToken('user-1');

    await expect(
      verifyAccessToken(refreshToken),
    ).rejects.toBeInstanceOf(ApiError);
  });
});

describe('signing secrets', () => {
  it('refuses to sign without a secret', async () => {
    delete process.env.JWT_ACCESS_SECRET;

    await expect(signAccessToken(CLAIMS)).rejects.toThrow(
      'JWT_ACCESS_SECRET',
    );
  });

  it('refuses a secret shorter than 32 characters', async () => {
    process.env.JWT_ACCESS_SECRET = 'too-short';

    await expect(signAccessToken(CLAIMS)).rejects.toThrow(
      'at least 32 characters',
    );
  });
});

describe('refresh tokens', () => {
  it('carries a refresh marker instead of a role', async () => {
    const token = await signRefreshToken('user-1');
    const payload = token.split('.')[1] ?? '';
    const decoded = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8'),
    ) as Record<string, unknown>;

    expect(decoded.type).toBe('refresh');
    expect(decoded.sub).toBe('user-1');
    expect(decoded.schoolId).toBeUndefined();
  });
});

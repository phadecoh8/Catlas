import type {
  Request,
} from 'express';
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';
import {
  requireAuth, requireRole,
} from '../middleware/auth.js';
import {
  ApiError,
} from '../utils/errors.js';
import {
  signAccessToken,
} from '../utils/tokens.js';
import {
  captureNext, createRequest, createResponse,
} from './helpers/test-app.js';

const SECRET = 'catlas-test-secret-that-is-long-enough-to-use';

beforeEach(() => {
  process.env.JWT_ACCESS_SECRET = SECRET;
});

afterEach(() => {
  delete process.env.JWT_ACCESS_SECRET;
});

describe('requireAuth', () => {
  it('rejects a request without a bearer token', () => {
    const captured = captureNext();

    requireAuth(createRequest(), createResponse(), captured.next);

    expect(captured.calls).toHaveLength(1);
    expect((captured.calls[0] as ApiError).code).toBe('UNAUTHORIZED');
  });

  it('rejects a header that does not use the Bearer scheme', () => {
    const request = createRequest({
      headers: {
        authorization: 'Basic dXNlcjpwYXNz',
      },
    });
    const captured = captureNext();

    requireAuth(request, createResponse(), captured.next);

    expect((captured.calls[0] as ApiError).status).toBe(401);
  });

  it('attaches the claims and continues for a valid token', async () => {
    const token = await signAccessToken({
      userId: 'user-1',
      schoolId: 'school-1',
      role: 'student',
    });
    const request = createRequest({
      headers: {
        authorization: `Bearer ${token}`,
      },
    });
    const captured = captureNext();

    requireAuth(request, createResponse(), captured.next);

    await vi.waitFor(() => {
      expect(captured.calls).toHaveLength(1);
    });

    expect(captured.calls[0]).toBeUndefined();
    expect(request.user).toEqual({
      userId: 'user-1',
      schoolId: 'school-1',
      role: 'student',
    });
  });

  it('rejects a token it cannot verify', async () => {
    const request = createRequest({
      headers: {
        authorization: 'Bearer not-a-real-token',
      },
    });
    const captured = captureNext();

    requireAuth(request, createResponse(), captured.next);

    await vi.waitFor(() => {
      expect(captured.calls).toHaveLength(1);
    });

    expect((captured.calls[0] as ApiError).code).toBe('UNAUTHORIZED');
    expect(request.user).toBeUndefined();
  });
});

describe('requireRole', () => {
  function requestWithRole(role: string): Request {
    const request = createRequest();

    request.user = {
      userId: 'user-1',
      schoolId: 'school-1',
      role,
    };

    return request;
  }

  it('continues when the role matches', () => {
    const captured = captureNext();

    requireRole('founder')(
      requestWithRole('founder'),
      createResponse(),
      captured.next,
    );

    expect(captured.calls).toEqual([undefined]);
  });

  it('accepts any of the listed roles', () => {
    const captured = captureNext();

    requireRole('hod', 'committee')(
      requestWithRole('committee'),
      createResponse(),
      captured.next,
    );

    expect(captured.calls).toEqual([undefined]);
  });

  it('refuses a role that is not listed', () => {
    const captured = captureNext();

    requireRole('founder', 'vc')(
      requestWithRole('student'),
      createResponse(),
      captured.next,
    );

    const error = captured.calls[0] as ApiError;

    expect(error.code).toBe('FORBIDDEN');
    expect(error.status).toBe(403);
  });

  it('refuses an unauthenticated request', () => {
    const captured = captureNext();

    requireRole('founder')(
      createRequest(),
      createResponse(),
      captured.next,
    );

    expect((captured.calls[0] as ApiError).code).toBe('UNAUTHORIZED');
  });
});

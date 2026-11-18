import {
  describe, expect, it,
} from 'vitest';
import {
  ApiError,
  conflict,
  forbidden,
  notFound,
  rateLimited,
  sessionLocked,
  unauthorized,
  validationError,
  type ErrorCode,
} from '../utils/errors.js';

const statusCases: Array<[ErrorCode, number]> = [
  ['VALIDATION_FAILED', 400],
  ['UNAUTHORIZED', 401],
  ['FORBIDDEN', 403],
  ['FORBIDDEN_SCOPE', 403],
  ['NOT_FOUND', 404],
  ['CONFLICT', 409],
  ['SESSION_LOCKED', 423],
  ['RATE_LIMITED', 429],
  ['INTERNAL', 500],
];

describe('error status codes', () => {
  it.each(statusCases)('maps %s to %i', (code, status) => {
    const error = new ApiError(code, 'Something went wrong.');

    expect(error.status).toBe(status);
    expect(error.code).toBe(code);
  });
});

describe('ApiError', () => {
  it('keeps field details for the client', () => {
    const error = validationError([
      {
        field: 'limit',
        message: 'limit must be a number of at least 1.',
      },
    ]);

    expect(error.details).toEqual([
      {
        field: 'limit',
        message: 'limit must be a number of at least 1.',
      },
    ]);
    expect(error.name).toBe('ApiError');
  });

  it('defaults to no details', () => {
    expect(new ApiError('INTERNAL', 'Boom.').details).toEqual([]);
  });
});

describe('error helpers', () => {
  it('uses the documented default messages', () => {
    expect(unauthorized().message).toBe(
      'Missing, expired or invalid token.',
    );
    expect(forbidden().message).toBe(
      'You cannot access this resource.',
    );
    expect(notFound().message).toBe('Resource not found.');
    expect(conflict().message).toBe(
      'The resource already exists.',
    );
    expect(sessionLocked().message).toBe(
      'The school session has ended.',
    );
    expect(rateLimited().message).toBe(
      'Too many requests. Try again later.',
    );
  });

  it('keeps a caller supplied message', () => {
    expect(unauthorized('Token expired.').message).toBe(
      'Token expired.',
    );
  });

  it('marks a scope failure as a 403 with its own code', () => {
    const error = forbidden('Out of your scope.', 'FORBIDDEN_SCOPE');

    expect(error.code).toBe('FORBIDDEN_SCOPE');
    expect(error.status).toBe(403);
  });

  it('locks uploads with a 423', () => {
    expect(sessionLocked().status).toBe(423);
  });

  it('is an Error, so the handler can catch it', () => {
    expect(validationError([])).toBeInstanceOf(Error);
  });
});

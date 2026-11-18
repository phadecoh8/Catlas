import {
  describe, expect, it,
} from 'vitest';
import {
  ApiError,
} from '../utils/errors.js';
import {
  paginated,
  paginationMiddleware,
  parsePagination,
} from '../utils/pagination.js';
import {
  captureNext, createRequest, createResponse,
} from './helpers/test-app.js';

describe('parsePagination', () => {
  it('uses the documented default limit of 20', () => {
    expect(parsePagination({
    })).toEqual({
      limit: 20,
      cursor: null,
    });
  });

  it('caps the limit at 50', () => {
    expect(parsePagination({
      limit: '500',
    }).limit).toBe(50);
  });

  it('rounds a fractional limit down', () => {
    expect(parsePagination({
      limit: '12.9',
    }).limit).toBe(12);
  });

  it.each(['0', '-3', 'many'])('rejects %s', (limit) => {
    expect(() => parsePagination({
      limit,
    })).toThrowError(ApiError);
  });

  it('names the field that failed validation', () => {
    try {
      parsePagination({
        limit: '0',
      });
    } catch (error) {
      expect((error as ApiError).code).toBe('VALIDATION_FAILED');
      expect((error as ApiError).details[0]?.field).toBe('limit');
    }
  });

  it('takes the first value of a repeated parameter', () => {
    expect(parsePagination({
      limit: ['30', '40'],
    }).limit).toBe(30);
  });

  it('keeps a cursor and treats an empty one as absent', () => {
    expect(parsePagination({
      cursor: 'abc',
    }).cursor).toBe('abc');
    expect(parsePagination({
      cursor: '',
    }).cursor).toBeNull();
  });
});

describe('paginated', () => {
  it('returns items and nextCursor', () => {
    const response = createResponse();

    paginated(response, [1, 2], 'next-page');

    expect(response.json).toHaveBeenCalledWith({
      items: [1, 2],
      nextCursor: 'next-page',
    });
  });

  it('signals the end of the list with a null cursor', () => {
    const response = createResponse();

    paginated(response, [], null);

    expect(response.json).toHaveBeenCalledWith({
      items: [],
      nextCursor: null,
    });
  });
});

describe('paginationMiddleware', () => {
  it('puts the parsed values on the request and continues', () => {
    const request = createRequest({
      query: {
        limit: '15',
        cursor: 'abc',
      },
    });
    const captured = captureNext();

    paginationMiddleware(request, createResponse(), captured.next);

    expect(request.pagination).toEqual({
      limit: 15,
      cursor: 'abc',
    });
    expect(captured.calls).toEqual([undefined]);
  });
});

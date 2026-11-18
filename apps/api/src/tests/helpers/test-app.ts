import type {
  NextFunction, Request, Response,
} from 'express';
import {
  vi, type Mock,
} from 'vitest';

export type CapturedNext = {
  calls: unknown[];
  next: NextFunction;
};

export type FakeResponse = Response & {
  json: Mock;
};

/**
 * Minimal Express request for middleware tests. Only the fields the
 * middleware reads are filled in.
 */
export function createRequest(
  overrides: Partial<Request> = {
  },
): Request {
  return {
    headers: {
    },
    query: {
    },
    ...overrides,
  } as unknown as Request;
}

export function createResponse(): FakeResponse {
  const json = vi.fn();

  return {
    json,
  } as unknown as FakeResponse;
}

/**
 * Collects whatever the middleware hands to next, so a test can check
 * both "no error" and the error that was passed on.
 */
export function captureNext(): CapturedNext {
  const calls: unknown[] = [];

  const next = (error?: unknown): void => {
    calls.push(error);
  };

  return {
    calls,
    next: next as NextFunction,
  };
}

import {
  describe, it,
} from 'vitest';

// The waitlist is served by the Next.js route handler in
// apps/web/src/app/api/waitlist/route.ts, and its tests live in
// apps/web/tests. The Express waitlist module is still a stub.
describe('api waitlist', () => {
  it.todo('stores a signup in the waitlist database');
  it.todo('refuses a second signup with the same email');
  it.todo('stores only the fields the waitlist form collects');
});

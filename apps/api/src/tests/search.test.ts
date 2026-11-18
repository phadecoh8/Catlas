import {
  describe, it,
} from 'vitest';

// The search module is still a stub. pg_trgm ranking is described in
// docs/ARCHITECTURE.md. Replace these placeholders with real tests when the
// module lands.
describe('search', () => {
  it.todo('ranks an exact building name first');
  it.todo('still matches a misspelt building name');
  it.todo('returns only buildings of the student school');
});

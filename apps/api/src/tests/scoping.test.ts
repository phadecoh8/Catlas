import {
  describe, it,
} from 'vitest';

// School scoping is rule 4 in AGENTS.md, but the modules that must enforce
// it are still stubs. Replace these placeholders with real tests when they
// land.
describe('school scoping', () => {
  it.todo('filters every school scoped query by school_id');
  it.todo('refuses a faculty that belongs to another school');
  it.todo('refuses a department that belongs to another faculty');
});

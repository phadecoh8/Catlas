import {
  describe, it,
} from 'vitest';

// The session lock middleware is still a stub. Rule 10 in AGENTS.md says
// uploads of events, classes and assignments stop once a school session has
// ended. Replace these placeholders with real tests when it lands.
describe('session lock', () => {
  it.todo('blocks a class post after the session has ended');
  it.todo('blocks an assignment post after the session has ended');
  it.todo('leaves a school whose session is still open alone');
});

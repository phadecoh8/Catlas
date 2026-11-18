import {
  describe, it,
} from 'vitest';

// The assistant module is still a stub. Rule 11 in AGENTS.md says no
// personal data may reach the AI service. Replace these placeholders with
// real tests when the module lands.
describe('assistant privacy', () => {
  it.todo('sends no personal data to the assistant service');
  it.todo('drops a phone number or email address from the prompt');
  it.todo('drops a matric or JAMB number from the prompt');
});

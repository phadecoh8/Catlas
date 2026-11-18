import {
  describe, it,
} from 'vitest';

// The retention job is still a stub. The windows it must respect are in
// docs/DATA-MODEL.md. Replace these placeholders with real tests when the
// job lands.
describe('data retention', () => {
  it.todo('deletes rows past their documented retention window');
  it.todo('keeps rows that are still inside the window');
  it.todo('keeps audit rows for as long as the document says');
});

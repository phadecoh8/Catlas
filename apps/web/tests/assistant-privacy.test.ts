// @vitest-environment node
import {
  describe,
  expect,
  it,
} from 'vitest';
import {
  sanitizeMessagesForAssistant,
  sanitizeTextForAssistant,
} from '@/lib/assistant/privacy';

describe('assistant privacy sanitization', () => {
  it('leaves ordinary questions unchanged', () => {
    const result = sanitizeTextForAssistant(
      'How do I find a building on campus?',
    );

    expect(result.text).toBe('How do I find a building on campus?');
    expect(result.removedPersonalData).toBe(false);
  });

  it('removes email addresses', () => {
    const result = sanitizeTextForAssistant(
      'My email is ada.lovelace@example.com, can I get help?',
    );

    expect(result.removedPersonalData).toBe(true);
    expect(result.text).not.toContain('ada.lovelace@example.com');
    expect(result.text).toContain('[removed personal detail]');
  });

  it.each([
    'Call me on 08012345678 please',
    'My number is +234 801 234 5678',
  ])('removes phone numbers from "%s"', (input) => {
    const result = sanitizeTextForAssistant(input);

    expect(result.removedPersonalData).toBe(true);
    expect(result.text).not.toMatch(/08012345678|801 234 5678/);
  });

  it('removes a declared name', () => {
    const result = sanitizeTextForAssistant(
      'My name is Ada Obi and I need help signing in.',
    );

    expect(result.removedPersonalData).toBe(true);
    expect(result.text).not.toContain('Ada Obi');
    expect(result.text).toContain('[removed personal detail]');
    expect(result.text).toContain('I need help signing in.');
  });

  it('removes passwords and verification codes', () => {
    const password = sanitizeTextForAssistant(
      'My password is Secret123',
    );
    const otp = sanitizeTextForAssistant(
      'The verification code: 483920',
    );

    expect(password.removedPersonalData).toBe(true);
    expect(password.text).not.toContain('Secret123');
    expect(otp.removedPersonalData).toBe(true);
    expect(otp.text).not.toContain('483920');
  });

  it('removes JAMB, matric and student ID numbers', () => {
    const jamb = sanitizeTextForAssistant(
      'My JAMB is 12345678AB',
    );
    const matric = sanitizeTextForAssistant(
      'My matric no: F/2023/1234',
    );
    const studentId = sanitizeTextForAssistant(
      'Student ID 2023123456',
    );

    expect(jamb.removedPersonalData).toBe(true);
    expect(jamb.text).not.toContain('12345678AB');
    expect(matric.removedPersonalData).toBe(true);
    expect(matric.text).not.toContain('F/2023/1234');
    expect(studentId.removedPersonalData).toBe(true);
    expect(studentId.text).not.toContain('2023123456');
  });

  it('sanitizes user messages only and reports removal', () => {
    const result = sanitizeMessagesForAssistant([
      {
        role: 'user',
        content: 'Email me at ada@example.com',
      },
      {
        role: 'assistant',
        content: 'I cannot see email addresses.',
      },
      {
        role: 'user',
        content: 'Where is the library?',
      },
    ]);

    expect(result.removedPersonalData).toBe(true);
    expect(result.messages[0]?.content).not.toContain(
      'ada@example.com',
    );
    expect(result.messages[1]?.content).toBe(
      'I cannot see email addresses.',
    );
    expect(result.messages[2]?.content).toBe(
      'Where is the library?',
    );
  });
});

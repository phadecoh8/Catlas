import {
  z,
} from 'zod';

export const PASSWORD_POLICY_MESSAGE =
  'Use 6 to 8 characters, including an uppercase letter, a number, '
  + 'and one of these symbols: # $ % & * !.';

export const PASSWORD_PATTERN =
  /^(?=.*[A-Z])(?=.*[0-9])(?=.*[#$%&*!]).{6,8}$/;

export const passwordSchema = z.string()
  .min(6)
  .max(8)
  .regex(PASSWORD_PATTERN);

export function isPasswordValid(password: string): boolean {
  return PASSWORD_PATTERN.test(password);
}

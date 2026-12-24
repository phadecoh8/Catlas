import {
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

const mocks = vi.hoisted(() => {
  return {
    signOut: vi.fn(),
  };
});

vi.mock('@/lib/auth/client', () => {
  return {
    signOut: mocks.signOut,
  };
});

import {
  SignOutButton,
} from '@/components/auth/sign-out-button';

beforeEach(() => {
  mocks.signOut.mockReset();
});

describe('sign out button', () => {
  it('ends the session and returns to login', () => {
    render(
      <SignOutButton />,
    );

    fireEvent.click(screen.getByRole('button', {
      name: 'Sign out',
    }));

    expect(mocks.signOut).toHaveBeenCalledWith({
      redirectTo: '/login',
    });
  });

  it('supports a custom account action label and icon', () => {
    render(
      <SignOutButton
        className="outline-action account-signout-button"
        label="SIGN OUT"
        showIcon
      />,
    );

    const button = screen.getByRole('button', {
      name: 'SIGN OUT',
    });

    expect(button.className).toBe(
      'outline-action account-signout-button',
    );
    expect(button.querySelector('svg')).toBeTruthy();
  });
});

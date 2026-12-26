import {
  fireEvent,
  render as baseRender,
  screen,
  waitFor,
} from '@testing-library/react';
import type {
  RenderOptions,
} from '@testing-library/react';
import type {
  AnchorHTMLAttributes,
  ReactNode,
} from 'react';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  Providers,
} from '@/app/providers';

function render(ui: React.ReactElement, options?: RenderOptions) {
  return baseRender(ui, {
    ...options,
    wrapper: Providers,
  });
}

const mocks = vi.hoisted(() => {
  return {
    requestPasswordReset: vi.fn(),
    verifyPasswordResetCode: vi.fn(),
    verifyPasswordResetToken: vi.fn(),
    recordImportantActivity: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  };
});

vi.mock('next/link', () => {
  return {
    default: ({
      children,
      href,
      ...rest
    }: AnchorHTMLAttributes<HTMLAnchorElement> & {
      children: ReactNode;
      href: string;
    }) => {
      return (
        <a href={href} {...rest}>
          {children}
        </a>
      );
    },
  };
});

vi.mock('next/navigation', () => {
  return {
    useRouter: () => {
      return {
        replace: mocks.replace,
        refresh: mocks.refresh,
      };
    },
  };
});

vi.mock('@/lib/auth/client', () => {
  return {
    requestPasswordReset: mocks.requestPasswordReset,
    verifyPasswordResetCode: mocks.verifyPasswordResetCode,
    verifyPasswordResetToken: mocks.verifyPasswordResetToken,
  };
});

vi.mock('@/lib/site-activity', () => {
  return {
    recordImportantActivity: mocks.recordImportantActivity,
  };
});

import {
  ForgotPasswordForm,
} from '@/components/auth/forgot-password-form';
import {
  ResetPasswordForm,
} from '@/components/auth/reset-password-form';

const fetchMock = vi.fn();

beforeEach(() => {
  mocks.requestPasswordReset.mockReset();
  mocks.verifyPasswordResetCode.mockReset();
  mocks.verifyPasswordResetToken.mockReset();
  mocks.recordImportantActivity.mockReset();
  mocks.replace.mockReset();
  mocks.refresh.mockReset();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('forgot password form', () => {
  it('asks for a valid email before requesting a code', () => {
    render(<ForgotPasswordForm />);

    fireEvent.change(screen.getByLabelText('Email address'), {
      target: {
        value: 'not-an-email',
      },
    });
    fireEvent.submit(
      screen.getByRole('button', {
        name: 'Send reset code',
      }).closest('form') as HTMLFormElement,
    );

    expect(screen.getByRole('alert').textContent).toContain(
      'Enter the email address',
    );
    expect(mocks.requestPasswordReset).not.toHaveBeenCalled();
  });

  it('shows a generic success message and links to the reset form', async () => {
    mocks.requestPasswordReset.mockResolvedValue({
      ok: true,
    });
    render(<ForgotPasswordForm />);

    fireEvent.change(screen.getByLabelText('Email address'), {
      target: {
        value: '  student@example.com  ',
      },
    });
    fireEvent.click(screen.getByRole('button', {
      name: 'Send reset code',
    }));

    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain(
        'If an account exists for that email',
      );
    });
    expect(mocks.requestPasswordReset).toHaveBeenCalledWith(
      'student@example.com',
    );

    const button = screen.getByRole('button', {
      name: /Try again in 60s/,
    }) as HTMLButtonElement;

    expect(button.disabled).toBe(true);
    expect(screen.getByRole('link', {
      name: 'Enter reset code',
    }).getAttribute('href')).toBe(
      '/reset-password?email=student%40example.com',
    );
  });

  it('shows a cooldown when reset requests are rate limited', async () => {
    mocks.requestPasswordReset.mockResolvedValue({
      ok: false,
      reason: 'rate_limited',
    });
    render(<ForgotPasswordForm />);

    fireEvent.change(screen.getByLabelText('Email address'), {
      target: {
        value: 'student@example.com',
      },
    });
    fireEvent.click(screen.getByRole('button', {
      name: 'Send reset code',
    }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain(
        'Too many attempts',
      );
    });
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByRole('button', {
      name: /Try again in 60s/,
    })).toBeTruthy();
  });

  it('reports when password reset is unavailable', async () => {
    mocks.requestPasswordReset.mockResolvedValue({
      ok: false,
      reason: 'unavailable',
    });
    render(<ForgotPasswordForm />);

    fireEvent.change(screen.getByLabelText('Email address'), {
      target: {
        value: 'student@example.com',
      },
    });
    fireEvent.click(screen.getByRole('button', {
      name: 'Send reset code',
    }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain(
        'Password reset is unavailable',
      );
    });
  });
});

describe('reset password form', () => {
  it(
    'verifies the emailed code automatically and opens the password step',
    async () => {
      mocks.verifyPasswordResetCode.mockResolvedValue({
        ok: true,
      });
      render(
        <ResetPasswordForm
          initialCode="123456"
          initialEmail="student@example.com"
        />,
      );

      expect(screen.getByRole('status').textContent).toContain('Verifying');

      await waitFor(() => {
        expect(mocks.verifyPasswordResetCode).toHaveBeenCalledWith(
          'student@example.com',
          '123456',
        );
      });
      expect(await screen.findByRole('heading', {
        name: 'Choose a new password',
      })).toBeTruthy();
      expect(screen.getByRole('link', {
        name: 'Back to sign in',
      }).getAttribute('href')).toBe('/login');
    },
  );

  it('verifies the reset link token hash automatically', async () => {
    mocks.verifyPasswordResetToken.mockResolvedValue({
      ok: true,
    });
    render(
      <ResetPasswordForm
        initialCode=""
        initialEmail="student@example.com"
        initialTokenHash="recovery-hash"
      />,
    );

    await waitFor(() => {
      expect(mocks.verifyPasswordResetToken).toHaveBeenCalledWith(
        'recovery-hash',
      );
    });
    expect(await screen.findByRole('heading', {
      name: 'Choose a new password',
    })).toBeTruthy();
  });

  it('returns to the code form when verification fails', async () => {
    mocks.verifyPasswordResetCode.mockResolvedValue({
      ok: false,
      message: 'That code is invalid or has expired.',
    });
    render(
      <ResetPasswordForm
        initialCode="123456"
        initialEmail="student@example.com"
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain(
        'invalid or has expired',
      );
    });
    expect(screen.getByRole('heading', {
      name: 'Reset your password',
    })).toBeTruthy();
    expect(
      (screen.getByLabelText('Email address') as HTMLInputElement).value,
    ).toBe('student@example.com');
    expect(
      (screen.getByLabelText(/^Reset code/) as HTMLInputElement).value,
    ).toBe('123456');
  });

  it('validates password length and matching confirmation', async () => {
    mocks.verifyPasswordResetCode.mockResolvedValue({
      ok: true,
    });
    render(
      <ResetPasswordForm
        initialCode="123456"
        initialEmail="student@example.com"
      />,
    );

    await screen.findByRole('heading', {
      name: 'Choose a new password',
    });

    const form = screen.getByRole('button', {
      name: 'Update password',
    }).closest('form') as HTMLFormElement;

    fireEvent.change(screen.getByLabelText('New password'), {
      target: {
        value: 'short',
      },
    });
    fireEvent.change(screen.getByLabelText('Confirm new password'), {
      target: {
        value: 'short',
      },
    });
    fireEvent.submit(form);

    expect(screen.getByRole('alert').textContent).toContain(
      'at least 12 characters',
    );

    fireEvent.change(screen.getByLabelText('New password'), {
      target: {
        value: 'a-new-long-password',
      },
    });
    fireEvent.change(screen.getByLabelText('Confirm new password'), {
      target: {
        value: 'a-different-long-password',
      },
    });
    fireEvent.submit(form);

    expect(screen.getByRole('alert').textContent).toContain(
      'do not match',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('updates the password and redirects to the dashboard', async () => {
    mocks.verifyPasswordResetCode.mockResolvedValue({
      ok: true,
    });
    fetchMock.mockResolvedValue(Response.json({
      message: 'Password updated.',
      redirectTo: '/home',
    }));
    render(
      <ResetPasswordForm
        initialCode="123456"
        initialEmail="student@example.com"
      />,
    );

    await screen.findByRole('heading', {
      name: 'Choose a new password',
    });
    fireEvent.change(screen.getByLabelText('New password'), {
      target: {
        value: 'a-new-long-password',
      },
    });
    fireEvent.change(screen.getByLabelText('Confirm new password'), {
      target: {
        value: 'a-new-long-password',
      },
    });
    fireEvent.click(screen.getByRole('button', {
      name: 'Update password',
    }));

    await waitFor(() => {
      expect(mocks.replace).toHaveBeenCalledWith('/home');
    });
    expect(mocks.refresh).toHaveBeenCalled();
    expect(mocks.recordImportantActivity).toHaveBeenCalledWith(
      'AUTH',
      'Password reset succeeded',
    );
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/reset-password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        newPassword: 'a-new-long-password',
      }),
    });
  });

  it('shows the route error message when updating fails', async () => {
    mocks.verifyPasswordResetCode.mockResolvedValue({
      ok: true,
    });
    fetchMock.mockResolvedValue(Response.json({
      error: {
        message: 'Could not finish the password reset.',
      },
    }, {
      status: 502,
    }));
    render(
      <ResetPasswordForm
        initialCode="123456"
        initialEmail="student@example.com"
      />,
    );

    await screen.findByRole('heading', {
      name: 'Choose a new password',
    });
    fireEvent.change(screen.getByLabelText('New password'), {
      target: {
        value: 'a-new-long-password',
      },
    });
    fireEvent.change(screen.getByLabelText('Confirm new password'), {
      target: {
        value: 'a-new-long-password',
      },
    });
    fireEvent.click(screen.getByRole('button', {
      name: 'Update password',
    }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain(
        'Could not finish the password reset.',
      );
    });
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it('reports when the network is unavailable during the update', async () => {
    mocks.verifyPasswordResetCode.mockResolvedValue({
      ok: true,
    });
    fetchMock.mockRejectedValue(new Error('offline'));
    render(
      <ResetPasswordForm
        initialCode="123456"
        initialEmail="student@example.com"
      />,
    );

    await screen.findByRole('heading', {
      name: 'Choose a new password',
    });
    fireEvent.change(screen.getByLabelText('New password'), {
      target: {
        value: 'a-new-long-password',
      },
    });
    fireEvent.change(screen.getByLabelText('Confirm new password'), {
      target: {
        value: 'a-new-long-password',
      },
    });
    fireEvent.click(screen.getByRole('button', {
      name: 'Update password',
    }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain(
        'unavailable right now',
      );
    });
  });
});

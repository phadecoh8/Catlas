import {
  fireEvent, render, screen, waitFor,
} from '@testing-library/react';
import {
  beforeEach, describe, expect, it, vi,
} from 'vitest';
import {
  VerifyEmailForm,
} from '@/components/auth/verify-email-form';

const mocks = vi.hoisted(() => {
  return {
    verifyOtp: vi.fn(),
    resend: vi.fn(),
    getClientSession: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  };
});

vi.mock('@/lib/supabase/client', () => {
  return {
    createClient: () => {
      return {
        auth: {
          verifyOtp: mocks.verifyOtp,
          resend: mocks.resend,
        },
      };
    },
  };
});

vi.mock('@/lib/auth/client', () => {
  return {
    getClientSession: mocks.getClientSession,
    verifyEmailToken: async (tokenHash: string) => {
      const {
        error,
      } = await mocks.verifyOtp({
        token_hash: tokenHash,
        type: 'signup',
      });

      if (!error) {
        return {
          ok: true,
        };
      }

      return {
        ok: false,
        message:
          'That code is invalid or has expired. Send a new code and try again.',
      };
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

beforeEach(() => {
  mocks.verifyOtp.mockReset();
  mocks.resend.mockReset();
  mocks.getClientSession.mockReset();
  mocks.replace.mockReset();
  mocks.refresh.mockReset();
  mocks.verifyOtp.mockResolvedValue({
    data: {
    },
    error: null,
  });
  mocks.resend.mockResolvedValue({
    data: {
    },
    error: null,
  });
  mocks.getClientSession.mockResolvedValue({
    redirectTo: '/home',
  });
});

describe('verify email form', () => {
  it('verifies automatically when opened from the email link', async () => {
    render(
      <VerifyEmailForm
        initialCode="123456"
        initialEmail="student+test@example.com"
      />,
    );

    expect(screen.getByRole('status').textContent).toContain('Verifying');

    await waitFor(() => {
      expect(mocks.verifyOtp).toHaveBeenCalledWith({
        email: 'student+test@example.com',
        token: '123456',
        type: 'signup',
      });
    });

    await waitFor(() => {
      expect(mocks.replace).toHaveBeenCalledWith('/home');
    });
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it('verifies automatically with the link token hash', async () => {
    render(
      <VerifyEmailForm
        initialCode=""
        initialEmail="student@example.com"
        initialTokenHash="signup-hash"
      />,
    );

    await waitFor(() => {
      expect(mocks.verifyOtp).toHaveBeenCalledWith({
        token_hash: 'signup-hash',
        type: 'signup',
      });
    });
    await waitFor(() => {
      expect(mocks.replace).toHaveBeenCalledWith('/home');
    });
  });

  it('shows the form with the link code after an expired code', async () => {
    mocks.verifyOtp.mockResolvedValue({
      data: {
        user: null,
        session: null,
      },
      error: {
        code: 'otp_expired',
        status: 403,
        message: 'Token has expired or is invalid',
      },
    });
    render(
      <VerifyEmailForm
        initialCode="123456"
        initialEmail="student@example.com"
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain(
        'invalid or has expired',
      );
    });

    expect(
      (screen.getByLabelText(/Verification code/) as HTMLInputElement).value,
    ).toBe('123456');
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it('verifies a manually typed code and opens home', async () => {
    render(<VerifyEmailForm initialCode="" initialEmail="" />);

    fireEvent.change(screen.getByLabelText('Email address'), {
      target: {
        value: 'student@example.com',
      },
    });
    fireEvent.change(screen.getByLabelText(/Verification code/), {
      target: {
        value: '12a34-56-78',
      },
    });
    fireEvent.click(screen.getByRole('button', {
      name: 'Verify email',
    }));

    await waitFor(() => {
      expect(mocks.verifyOtp).toHaveBeenCalledWith({
        email: 'student@example.com',
        token: '12345678',
        type: 'signup',
      });
    });
    await waitFor(() => {
      expect(mocks.replace).toHaveBeenCalledWith('/home');
    });
  });

  it('asks for a verification code before verifying', async () => {
    render(<VerifyEmailForm initialCode="" initialEmail="" />);

    fireEvent.change(screen.getByLabelText('Email address'), {
      target: {
        value: 'student@example.com',
      },
    });
    fireEvent.change(screen.getByLabelText(/Verification code/), {
      target: {
        value: '123',
      },
    });
    fireEvent.submit(
      screen.getByRole('button', {
        name: 'Verify email',
      }).closest('form') as HTMLFormElement,
    );

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain(
        'verification code',
      );
    });
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
  });

  it('sends a new code and starts a cooldown', async () => {
    render(
      <VerifyEmailForm
        initialCode=""
        initialEmail="student@example.com"
      />,
    );

    fireEvent.click(screen.getByRole('button', {
      name: 'Send a new code',
    }));

    await waitFor(() => {
      expect(mocks.resend).toHaveBeenCalledWith({
        type: 'signup',
        email: 'student@example.com',
      });
    });
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain(
        'We sent a new code',
      );
    });
    const button = screen.getByRole('button', {
      name: /Send a new code in 60s/,
    }) as HTMLButtonElement;

    expect(button.disabled).toBe(true);
  });

  it('asks to sign in when verification worked but no session opened', async () => {
    mocks.getClientSession.mockResolvedValue(null);
    render(
      <VerifyEmailForm
        initialCode="123456"
        initialEmail="student@example.com"
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole('heading').textContent).toContain(
        'Email verified',
      );
    });
    expect(screen.getByRole('link', {
      name: 'Go to sign in',
    }).getAttribute('href')).toBe('/login');
    expect(mocks.replace).not.toHaveBeenCalled();
  });
});

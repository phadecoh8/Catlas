import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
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
        message: 'That code is invalid or has expired. Send a new code and try again.',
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
        initialEmail=""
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

  it('shows the masked email and six OTP boxes', async () => {
    render(<VerifyEmailForm initialCode="" initialEmail="" />);

    fireEvent.change(screen.getByLabelText('Email address'), {
      target: {
        value: 'student@example.com',
      },
    });

    expect(screen.getByText(/stu\u2022\u2022\u2022@example\.com/)).toBeTruthy();

    expect(
      screen.getAllByRole('textbox', {
        name: /Verification code digit [1-6] of 6/,
      }).length,
    ).toBe(6);
  });

  it('automatically verifies a completed code and opens home', async () => {
    render(<VerifyEmailForm initialCode="" initialEmail="" />);

    fireEvent.change(screen.getByLabelText('Email address'), {
      target: {
        value: 'student@example.com',
      },
    });
    for (const [index, digit] of '123456'.split('').entries()) {
      fireEvent.change(screen.getByRole('textbox', {
        name: `Verification code digit ${index + 1} of 6`,
      }), {
        target: {
          value: digit,
        },
      });
    }
    await waitFor(() => {
      expect(mocks.verifyOtp).toHaveBeenCalledWith({
        email: 'student@example.com',
        token: '123456',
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
    fireEvent.change(screen.getByRole('textbox', {
      name: 'Verification code digit 1 of 6',
    }), {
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
    vi.useFakeTimers();
    try {
      render(
        <VerifyEmailForm
          initialCode=""
          initialEmail="student@example.com"
        />,
      );

      expect(
        (screen.getByRole('button', {
          name: /Resend in 01:00/,
        }) as HTMLButtonElement).disabled,
      ).toBe(true);

      // Fast-forward the 60-second cooldown one second at a time so React
      // re-renders and reschedules the countdown timer after each tick.
      for (let i = 0; i < 60; i += 1) {
        await act(async () => {
          vi.advanceTimersByTime(1000);
        });
      }

      const resendButton = screen.getByRole('button', {
        name: 'Resend code',
      });
      expect((resendButton as HTMLButtonElement).disabled).toBe(false);

      await act(async () => {
        fireEvent.click(resendButton);
      });

      expect(mocks.resend).toHaveBeenCalledWith({
        type: 'signup',
        email: 'student@example.com',
      });
      expect(screen.getByRole('status').textContent).toContain(
        'We sent a new code',
      );
      expect(
        (screen.getByRole('button', {
          name: /Resend in 01:00/,
        }) as HTMLButtonElement).disabled,
      ).toBe(true);
    } finally {
      vi.useRealTimers();
    }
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

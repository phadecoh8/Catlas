import {
  fireEvent, render, screen, waitFor,
} from '@testing-library/react';
import {
  beforeEach, describe, expect, it, vi,
} from 'vitest';
import {
  LoginForm,
} from '@/components/auth/login-form';

const mocks = vi.hoisted(() => {
  return {
    signInWithPassword: vi.fn(),
    getClientSession: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    recordImportantActivity: vi.fn(),
  };
});

vi.mock('@/lib/auth/client', () => {
  return {
    signInWithPassword: mocks.signInWithPassword,
    getClientSession: mocks.getClientSession,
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

vi.mock('@/lib/site-activity', () => {
  return {
    recordImportantActivity: mocks.recordImportantActivity,
  };
});

function fillAndSubmit(
  email = 'student@example.com',
  password = 'a-long-password',
) {
  fireEvent.change(screen.getByLabelText('Email address'), {
    target: {
      value: email,
    },
  });
  fireEvent.change(screen.getByLabelText('Password'), {
    target: {
      value: password,
    },
  });
  fireEvent.click(screen.getByRole('button', {
    name: 'Sign in',
  }));
}

beforeEach(() => {
  mocks.signInWithPassword.mockReset();
  mocks.getClientSession.mockReset();
  mocks.replace.mockReset();
  mocks.refresh.mockReset();
  mocks.recordImportantActivity.mockReset();
});

describe('student login form', () => {
  it('asks for an email address and a password', () => {
    render(<LoginForm />);

    expect(screen.getByLabelText('Email address')).toBeTruthy();
    expect(screen.getByLabelText('Password')).toBeTruthy();
    expect(screen.queryByLabelText(/matric/i)).toBeNull();
    expect(screen.queryByLabelText(/jamb/i)).toBeNull();
  });

  it('signs in with the typed email and password', async () => {
    mocks.signInWithPassword.mockResolvedValue(true);
    mocks.getClientSession.mockResolvedValue({
      redirectTo: '/home',
    });
    render(<LoginForm />);

    fillAndSubmit('student@example.com', 'a-long-password');

    await waitFor(() => {
      expect(mocks.signInWithPassword).toHaveBeenCalledWith(
        'student@example.com',
        'a-long-password',
      );
    });
  });

  it('explains a failed sign in', async () => {
    mocks.signInWithPassword.mockResolvedValue(false);
    render(<LoginForm />);

    fillAndSubmit();

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain(
        'Sign in failed',
      );
    });
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it('follows the redirect the session asks for', async () => {
    mocks.signInWithPassword.mockResolvedValue(true);
    mocks.getClientSession.mockResolvedValue({
      redirectTo: '/change-password',
    });
    render(<LoginForm />);

    fillAndSubmit();

    await waitFor(() => {
      expect(mocks.replace).toHaveBeenCalledWith('/change-password');
    });
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it('falls back to the home page when there is no redirect', async () => {
    mocks.signInWithPassword.mockResolvedValue(true);
    mocks.getClientSession.mockResolvedValue(null);
    render(<LoginForm />);

    fillAndSubmit();

    await waitFor(() => {
      expect(mocks.replace).toHaveBeenCalledWith('/home');
    });
  });

  it('reports an unavailable sign in service', async () => {
    mocks.signInWithPassword.mockRejectedValue(new Error('network down'));
    render(<LoginForm />);

    fillAndSubmit();

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain(
        'Sign in is unavailable',
      );
    });
  });
});

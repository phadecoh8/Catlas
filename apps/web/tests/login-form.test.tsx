import {
  fireEvent,
  render as baseRender,
  screen,
  waitFor,
} from '@testing-library/react';
import type {
  RenderOptions,
} from '@testing-library/react';
import {
  beforeEach, describe, expect, it, vi,
} from 'vitest';
import {
  LoginForm,
} from '@/components/auth/login-form';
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
    signInWithPassword: vi.fn(),
    getClientSession: vi.fn(),
    push: vi.fn(),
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
        push: mocks.push,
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

vi.mock('@/hooks/use-school-options', () => {
  return {
    useSchoolOptions: () => {
      return {
        schools: [
          {
            id: 'school-1',
            name: 'Federal University of Oye',
          },
          {
            id: 'school-2',
            name: 'Other Campus',
          },
        ],
        status: 'ready',
        error: '',
      };
    },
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
    name: 'Continue to Catlas',
  }));
}

beforeEach(() => {
  mocks.signInWithPassword.mockReset();
  mocks.getClientSession.mockReset();
  mocks.push.mockReset();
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

  it('shows and hides the password with the eye toggle', () => {
    render(<LoginForm />);

    const password = screen.getByLabelText('Password') as HTMLInputElement;

    expect(password.type).toBe('password');

    fireEvent.click(screen.getByRole('button', {
      name: 'Show password',
    }));

    expect(password.type).toBe('text');

    fireEvent.click(screen.getByRole('button', {
      name: 'Hide password',
    }));

    expect(password.type).toBe('password');
  });

  it('signs in with the typed email and password', async () => {
    mocks.signInWithPassword.mockResolvedValue({
      ok: true,
    });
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
    mocks.signInWithPassword.mockResolvedValue({
      ok: false,
      reason: 'unknown',
    });
    render(<LoginForm />);

    fillAndSubmit();

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain(
        'Sign in failed',
      );
    });
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it('sends an unverified student to the code page', async () => {
    mocks.signInWithPassword.mockResolvedValue({
      ok: false,
      reason: 'email_not_confirmed',
    });
    render(<LoginForm />);

    fillAndSubmit('Ada+Test@Example.com', 'a-long-password');

    await waitFor(() => {
      expect(mocks.push).toHaveBeenCalledWith(
        '/verify-email?email=Ada%2BTest%40Example.com',
      );
    });
    expect(mocks.getClientSession).not.toHaveBeenCalled();
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it('explains when sign in is rate limited', async () => {
    mocks.signInWithPassword.mockResolvedValue({
      ok: false,
      reason: 'rate_limited',
    });
    render(<LoginForm />);

    fillAndSubmit();

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain(
        'Too many attempts',
      );
    });
  });

  it('follows the redirect the session asks for', async () => {
    mocks.signInWithPassword.mockResolvedValue({
      ok: true,
    });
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

  it('falls back to the home page when the session has no redirect', async () => {
    mocks.signInWithPassword.mockResolvedValue({
      ok: true,
    });
    mocks.getClientSession.mockResolvedValue({
      redirectTo: '',
    });
    render(<LoginForm />);

    fillAndSubmit();

    await waitFor(() => {
      expect(mocks.replace).toHaveBeenCalledWith('/home');
    });
  });

  it('does not navigate when the session is missing', async () => {
    mocks.signInWithPassword.mockResolvedValue({
      ok: true,
    });
    mocks.getClientSession.mockResolvedValue(null);
    render(<LoginForm />);

    fillAndSubmit();

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain(
        'could not open your account session',
      );
    });
    expect(mocks.replace).not.toHaveBeenCalled();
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

  it('shows the school selector and forgot password link', () => {
    render(<LoginForm />);

    const school = screen.getByLabelText('School') as HTMLSelectElement;

    expect(school.tagName).toBe('SELECT');
    expect(screen.getByRole('option', {
      name: 'Federal University of Oye',
    })).toBeTruthy();
    expect(screen.getByRole('link', {
      name: 'Forgot password?',
    }).getAttribute('href')).toBe('/forgot-password');
  });

  it('offers guest access without a selected school', () => {
    render(<LoginForm />);

    fireEvent.click(screen.getByRole('button', {
      name: /Continue as guest/,
    }));

    expect(mocks.push).toHaveBeenCalledWith('/guest');
  });

  it('carries the selected school to guest access', () => {
    render(<LoginForm />);

    const school = screen.getByLabelText('School') as HTMLSelectElement;
    fireEvent.change(school, {
      target: {
        value: 'school-1',
      },
    });

    fireEvent.click(screen.getByRole('button', {
      name: /Continue as guest/,
    }));

    expect(mocks.push).toHaveBeenCalledWith('/guest?school=school-1');
  });

  it('does not advertise admin or dashboard links', () => {
    render(<LoginForm />);

    expect(screen.queryByRole('link', {
      name: /dashboard/i,
    })).toBeNull();
    expect(screen.queryByRole('link', {
      name: /admin/i,
    })).toBeNull();
    expect(screen.queryByRole('link', {
      name: /meh/i,
    })).toBeNull();
  });
});

import {
  fireEvent, render, screen, waitFor,
} from '@testing-library/react';
import type {
  AnchorHTMLAttributes, ReactNode,
} from 'react';
import {
  beforeEach, describe, expect, it, vi,
} from 'vitest';
import {
  AdminLoginForm,
} from '@/components/admin/admin-login-form';

const mocks = vi.hoisted(() => {
  return {
    signInWithPassword: vi.fn(),
    getClientSession: vi.fn(),
    endClientSession: vi.fn(),
    recordImportantActivity: vi.fn(),
  };
});

vi.mock('@/lib/auth/client', () => {
  return {
    signInWithPassword: mocks.signInWithPassword,
    getClientSession: mocks.getClientSession,
    endClientSession: mocks.endClientSession,
  };
});

vi.mock('@/lib/site-activity', () => {
  return {
    recordImportantActivity: mocks.recordImportantActivity,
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
    }) => (
      <a href={href} {...rest}>
        {children}
      </a>
    ),
  };
});

const assign = vi.fn();

function fillAndSubmit() {
  fireEvent.change(screen.getByLabelText('Email'), {
    target: {
      value: 'admin@example.com',
    },
  });
  fireEvent.change(screen.getByLabelText('Password'), {
    target: {
      value: 'a-long-password',
    },
  });
  fireEvent.click(screen.getByRole('button', {
    name: 'Sign in',
  }));
}

function adminSession(role: string) {
  return {
    user: {
      id: 'user-1',
      email: 'admin@example.com',
      role,
      provider: 'supabase',
      mustChangePassword: false,
    },
    redirectTo: `/admin/${role}`,
  };
}

beforeEach(() => {
  mocks.signInWithPassword.mockReset();
  mocks.getClientSession.mockReset();
  mocks.endClientSession.mockReset();
  mocks.endClientSession.mockResolvedValue(undefined);
  mocks.recordImportantActivity.mockReset();
  assign.mockReset();
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: {
      assign,
      hash: '',
      host: 'localhost',
      hostname: 'localhost',
      href: 'http://localhost/',
      origin: 'http://localhost',
      pathname: '/',
      port: '',
      protocol: 'http:',
      search: '',
    },
  });
});

describe('admin login form', () => {
  it('asks for an admin email and password only', () => {
    render(<AdminLoginForm />);

    expect(screen.getByLabelText('Email')).toBeTruthy();
    expect(screen.getByLabelText('Password')).toBeTruthy();
    expect(screen.queryByLabelText(/code/i)).toBeNull();
  });

  it('rejects a student account and points to student login', async () => {
    mocks.signInWithPassword.mockResolvedValue({
      ok: true,
    });
    mocks.getClientSession.mockResolvedValue(adminSession('student'));
    render(<AdminLoginForm />);

    fillAndSubmit();

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain(
        'Student accounts cannot sign in here',
      );
    });
    expect(mocks.endClientSession).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', {
      name: 'Go to student login',
    }).getAttribute('href')).toBe('/login');
    expect(assign).not.toHaveBeenCalled();
  });

  it('sends a signed-in admin to the session redirect', async () => {
    mocks.signInWithPassword.mockResolvedValue({
      ok: true,
    });
    mocks.getClientSession.mockResolvedValue(adminSession('school'));
    render(<AdminLoginForm />);

    fillAndSubmit();

    await waitFor(() => {
      expect(assign).toHaveBeenCalledWith('/admin/school');
    });
    expect(mocks.recordImportantActivity).toHaveBeenCalledWith(
      'AUTH',
      'Admin sign-in succeeded - role=school',
    );
  });

  it('ends the session for a role without dashboard access', async () => {
    mocks.signInWithPassword.mockResolvedValue({
      ok: true,
    });
    mocks.getClientSession.mockResolvedValue(adminSession('visitor'));
    render(<AdminLoginForm />);

    fillAndSubmit();

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain(
        'does not have dashboard access',
      );
    });
    expect(mocks.endClientSession).toHaveBeenCalledTimes(1);
    expect(assign).not.toHaveBeenCalled();
  });

  it('reports invalid credentials without opening a session', async () => {
    mocks.signInWithPassword.mockResolvedValue({
      ok: false,
      reason: 'unknown',
    });
    render(<AdminLoginForm />);

    fillAndSubmit();

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain(
        'email or password is incorrect',
      );
    });
    expect(mocks.getClientSession).not.toHaveBeenCalled();
  });
});

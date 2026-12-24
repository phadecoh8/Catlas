import {
  fireEvent, render, screen, waitFor,
} from '@testing-library/react';
import {
  beforeEach, describe, expect, it, vi,
} from 'vitest';
import {
  DeleteAccountDialog,
} from '@/components/account/delete-account-dialog';

const mocks = vi.hoisted(() => {
  return {
    signOut: vi.fn(),
  };
});

vi.mock('@/lib/supabase/client', () => {
  return {
    createClient: () => {
      return {
        auth: {
          signOut: mocks.signOut,
        },
      };
    },
  };
});

const fetchMock = vi.fn();
const assign = vi.fn();

const checkLabels = [
  'I understand my account and profile will be deleted.',
  'I understand my bookmarks and notification history will be removed.',
  'I understand this cannot be undone.',
];

function fillAndDelete() {
  fireEvent.click(screen.getByRole('button', {
    name: 'Delete account',
  }));
  fireEvent.change(screen.getByLabelText('Type delete account to confirm'), {
    target: {
      value: 'delete account',
    },
  });
  checkLabels.forEach((label) => {
    fireEvent.click(screen.getByLabelText(label));
  });
  fireEvent.click(screen.getByRole('button', {
    name: 'Delete',
  }));
}

beforeEach(() => {
  mocks.signOut.mockReset();
  mocks.signOut.mockResolvedValue({
    error: null,
  });
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(new Response(JSON.stringify({
    message: 'Account deleted.',
  }), {
    status: 200,
  }));
  vi.stubGlobal('fetch', fetchMock);
  assign.mockReset();
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: {
      assign,
    },
  });
});

describe('delete account dialog', () => {
  it('keeps delete disabled until the phrase and every check are done', () => {
    render(<DeleteAccountDialog />);

    fireEvent.click(screen.getByRole('button', {
      name: 'Delete account',
    }));

    const deleteButton = screen.getByRole('button', {
      name: 'Delete',
    }) as HTMLButtonElement;

    expect(deleteButton.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText('Type delete account to confirm'), {
      target: {
        value: 'delete account',
      },
    });

    expect(deleteButton.disabled).toBe(true);

    fireEvent.click(screen.getByLabelText(checkLabels[0]));
    fireEvent.click(screen.getByLabelText(checkLabels[1]));

    expect(deleteButton.disabled).toBe(true);

    fireEvent.click(screen.getByLabelText(checkLabels[2]));

    expect(deleteButton.disabled).toBe(false);
  });

  it('deletes the account, clears the local session and goes to login', async () => {
    render(<DeleteAccountDialog />);

    fillAndDelete();

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    const [url, options] = fetchMock.mock.calls[0] as [
      string,
      RequestInit,
    ];

    expect(url).toBe('/api/auth/account');
    expect(options.method).toBe('DELETE');
    expect(JSON.parse(String(options.body))).toEqual({
      confirmation: 'delete account',
      confirmed: true,
    });

    await waitFor(() => {
      expect(mocks.signOut).toHaveBeenCalledWith({
        scope: 'local',
      });
    });
    expect(assign).toHaveBeenCalledWith('/login');
  });

  it('shows the server message when deletion is rejected', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({
      error: {
        code: 'ACCOUNT_DELETE_FAILED',
        message: 'We could not delete your account. Please try again later.',
      },
    }), {
      status: 502,
    }));
    render(<DeleteAccountDialog />);

    fillAndDelete();

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain(
        'We could not delete your account. Please try again later.',
      );
    });
    expect(mocks.signOut).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
  });
});

import {
  fireEvent, render, screen, waitFor,
} from '@testing-library/react';
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';
import {
  WaitlistForm,
} from '@/components/landing/waitlist-form';

const fetchMock = vi.fn();

function jsonResponse(
  body: unknown,
  ok = true,
) {
  return {
    ok,
    json: async () => body,
  };
}

function fillForm() {
  fireEvent.change(screen.getByLabelText('Name'), {
    target: {
      value: 'Ada Obi',
    },
  });
  fireEvent.change(screen.getByLabelText('School'), {
    target: {
      value: 'Federal University of Oye',
    },
  });
  fireEvent.change(screen.getByLabelText('Faculty'), {
    target: {
      value: 'Engineering',
    },
  });
  fireEvent.change(screen.getByLabelText('Department'), {
    target: {
      value: 'Mechatronics',
    },
  });
  fireEvent.change(screen.getByLabelText('Level'), {
    target: {
      value: '300',
    },
  });
  fireEvent.change(screen.getByLabelText('Email'), {
    target: {
      value: 'ada@example.com',
    },
  });
  fireEvent.click(screen.getByRole('checkbox'));
}

function submit() {
  fireEvent.click(screen.getByRole('button', {
    name: 'Join waitlist',
  }));
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('waitlist form', () => {
  it('posts the fields the route expects', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        message: 'You are on the list.',
      }),
    );
    render(<WaitlistForm />);

    fillForm();
    submit();

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    const [url, options] = fetchMock.mock.calls[0] as [
      string,
      {
        body: string;
      },
    ];
    const body = JSON.parse(options.body) as Record<string, unknown>;

    expect(url).toBe('/api/waitlist');
    expect(body).toMatchObject({
      name: 'Ada Obi',
      school: 'Federal University of Oye',
      faculty: 'Engineering',
      department: 'Mechatronics',
      level: '300',
      email: 'ada@example.com',
      consent: true,
      website: '',
    });
    expect(typeof body.startedAt).toBe('number');
  });

  it('shows the success message the route returns', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        message: 'You are on the list.',
      }),
    );
    render(<WaitlistForm />);

    fillForm();
    submit();

    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toBe(
        'You are on the list.',
      );
    });
  });

  it('shows the reason the route gave for refusing', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          message: 'This email is already on the waitlist.',
        },
        false,
      ),
    );
    render(<WaitlistForm />);

    fillForm();
    submit();

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(
        'This email is already on the waitlist.',
      );
    });
  });

  it('reports a request that never reached the server', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    render(<WaitlistForm />);

    fillForm();
    submit();

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain(
        'could not submit',
      );
    });
  });
});

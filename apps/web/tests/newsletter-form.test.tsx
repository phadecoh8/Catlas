import {
  fireEvent, render, screen, waitFor,
} from '@testing-library/react';
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';
import {
  NewsletterForm,
} from '@/components/landing/newsletter-form';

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
  fireEvent.change(screen.getByLabelText('Email address'), {
    target: {
      value: 'reader@example.com',
    },
  });
  fireEvent.click(screen.getByRole('checkbox'));
}

function submit() {
  fireEvent.click(screen.getByRole('button', {
    name: 'Subscribe to updates',
  }));
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('newsletter form', () => {
  it('submits an email address for a confirmation message', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        message: 'Check your inbox to confirm your subscription.',
      }),
    );
    render(<NewsletterForm />);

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

    expect(url).toBe('/api/newsletter');
    expect(body).toMatchObject({
      email: 'reader@example.com',
      consent: true,
      website: '',
    });
    expect(typeof body.startedAt).toBe('number');
    expect(screen.getByRole('status').textContent).toBe(
      'Check your inbox to confirm your subscription.',
    );
  });

  it('reports an address that is already subscribed', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          message: 'This email is already subscribed to the newsletter.',
        },
        false,
      ),
    );
    render(<NewsletterForm />);

    fillForm();
    submit();

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(
        'This email is already subscribed to the newsletter.',
      );
    });
  });

  it('requires an email address before the browser submits', () => {
    render(<NewsletterForm />);

    const input = screen.getByLabelText('Email address');

    expect((input as HTMLInputElement).required).toBe(true);
    expect((screen.getByRole('checkbox') as HTMLInputElement).required)
      .toBe(true);
  });

  it('reports a request that never reached the server', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    render(<NewsletterForm />);

    fillForm();
    submit();

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain(
        'could not subscribe',
      );
    });
  });
});

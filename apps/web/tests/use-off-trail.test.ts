import {
  act,
  renderHook,
} from '@testing-library/react';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  useOffTrail,
} from '@/hooks/use-off-trail';
import type {
  GeoPosition,
} from '@/hooks/use-geolocation';

const destination = {
  lat: 7.806,
  lng: 5.495,
};
const route = [
  {
    lat: 7.806,
    lng: 5.494,
  },
  destination,
];

function pointAt(
  lat: number,
  lng: number,
  accuracy = 5,
): GeoPosition {
  return {
    lat,
    lng,
    accuracy,
    timestamp: Date.now(),
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-23T10:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useOffTrail', () => {
  it('marks arrival within 20 metres of the destination', () => {
    const onReroute = vi.fn();
    const {
      result,
    } = renderHook(() => {
      return useOffTrail({
        point: pointAt(7.80605, 5.495),
        route,
        destination,
        onReroute,
      });
    });

    expect(result.current.hasArrived).toBe(true);
  });

  it('does not trigger a re-route when GPS is weak', async () => {
    const onReroute = vi.fn(() => Promise.resolve());

    renderHook(() => {
      return useOffTrail({
        point: pointAt(7.807, 5.4945, 80),
        route,
        destination,
        onReroute,
      });
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });

    expect(onReroute).not.toHaveBeenCalled();
  });

  it('re-routes after 5 seconds off the trail and waits 20 seconds', async () => {
    const resolvers: Array<() => void> = [];
    const onReroute = vi.fn(() => {
      return new Promise<void>((resolve) => {
        resolvers.push(resolve);
      });
    });
    const {
      result,
    } = renderHook(() => {
      return useOffTrail({
        point: pointAt(7.8065, 5.4945),
        route,
        destination,
        onReroute,
      });
    });

    expect(result.current.isOffTrail).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(4_000);
    });

    expect(onReroute).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_001);
    });

    expect(onReroute).toHaveBeenCalledTimes(1);
    expect(result.current.isRerouting).toBe(true);
    expect(result.current.autoRerouteCount).toBe(1);

    await act(async () => {
      resolvers[0]();
      await Promise.resolve();
    });

    expect(result.current.isRerouting).toBe(false);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(19_000);
    });

    expect(onReroute).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_100);
    });

    expect(onReroute).toHaveBeenCalledTimes(2);
  });

  it('stops after 5 automatic re-routes and offers a manual re-route', async () => {
    const onReroute = vi.fn(() => Promise.resolve());
    const {
      result,
    } = renderHook(() => {
      return useOffTrail({
        point: pointAt(7.8065, 5.4945),
        route,
        destination,
        onReroute,
      });
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_001);
    });

    for (let count = 0; count < 4; count += 1) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(20_001);
      });
    }

    expect(onReroute).toHaveBeenCalledTimes(5);
    expect(result.current.autoRerouteCount).toBe(5);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(20_001);
    });

    expect(onReroute).toHaveBeenCalledTimes(5);
    expect(result.current.needsManualReroute).toBe(true);

    await act(async () => {
      await result.current.rerouteNow();
    });

    expect(onReroute).toHaveBeenCalledTimes(6);
    expect(result.current.needsManualReroute).toBe(false);
    expect(result.current.autoRerouteCount).toBe(0);
  });

  it('uses twice the GPS accuracy when it is wider than 30 metres', async () => {
    const onReroute = vi.fn(() => Promise.resolve());
    const {
      result, rerender,
    } = renderHook(
      ({
        accuracy,
      }: {
        accuracy: number;
      }) => {
        return useOffTrail({
          point: pointAt(7.8065, 5.4945, accuracy),
          route,
          destination,
          onReroute,
        });
      },
      {
        initialProps: {
          accuracy: 30,
        },
      },
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(6_000);
    });

    expect(result.current.isOffTrail).toBe(false);
    expect(onReroute).not.toHaveBeenCalled();

    rerender({
      accuracy: 20,
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_001);
    });

    expect(onReroute).toHaveBeenCalledTimes(1);
  });
});

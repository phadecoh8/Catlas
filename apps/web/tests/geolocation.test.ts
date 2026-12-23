import {
  describe,
  expect,
  it,
} from 'vitest';
import {
  GEOLOCATION_DEADBAND_METRES,
  GEOLOCATION_SMOOTHING_FACTOR,
  smoothGeolocationPoint,
  type GeoPosition,
} from '@/hooks/use-geolocation';

function position(
  lat: number,
  lng: number,
  accuracy = 12,
  timestamp = 1_000,
): GeoPosition {
  return {
    lat,
    lng,
    accuracy,
    timestamp,
  };
}

describe('geolocation smoothing', () => {
  it('keeps the first reading unchanged', () => {
    const first = position(7.7915, 5.5087);

    expect(smoothGeolocationPoint(null, first)).toBe(first);
  });

  it('ignores movement inside the GPS jitter deadband', () => {
    const previous = position(7.7915, 5.5087);
    const jittered = position(
      7.7915 + 0.00002,
      5.5087 + 0.00002,
    );

    expect(GEOLOCATION_DEADBAND_METRES).toBe(6);
    expect(smoothGeolocationPoint(previous, jittered)).toBe(previous);
  });

  it('eases real movement between the deadband and snap radius', () => {
    const previous = position(7.7915, 5.5087);
    const moved = position(7.7918, 5.5087);
    const smoothed = smoothGeolocationPoint(previous, moved);

    expect(GEOLOCATION_SMOOTHING_FACTOR).toBe(0.35);
    expect(smoothed.lat).toBeCloseTo(7.791605, 6);
    expect(smoothed.lng).toBeCloseTo(5.5087, 6);
    expect(smoothed.accuracy).toBe(moved.accuracy);
  });

  it('snaps to a clearly new position', () => {
    const previous = position(7.7915, 5.5087);
    const moved = position(7.7935, 5.5087);

    expect(smoothGeolocationPoint(previous, moved)).toBe(moved);
  });
});

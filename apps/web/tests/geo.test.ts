import {
  describe, expect, it,
} from 'vitest';
import {
  bearingInDegrees,
  distanceInMetres,
  distanceToPolylineMetres,
  polylineLengthMetres,
  sortNearbyBuildings,
} from '@/lib/geo';

describe('geo helpers', () => {
  it('measures the distance between two campus points in metres', () => {
    const from = {
      lat: 7.806024834425393,
      lng: 5.4949744688978335,
    };
    const to = {
      lat: 7.807024834425393,
      lng: 5.4949744688978335,
    };

    // 0.001 degrees of latitude is about 111 metres.
    const distance = distanceInMetres(from, to);

    expect(distance).toBeGreaterThan(100);
    expect(distance).toBeLessThan(120);
  });

  it('returns zero for the same point', () => {
    const point = {
      lat: 7.806,
      lng: 5.495,
    };

    expect(distanceInMetres(point, point)).toBe(0);
  });

  it('sorts nearby buildings by distance', () => {
    const origin = {
      lat: 7.806,
      lng: 5.495,
    };
    const buildings = [
      {
        id: 'far',
        lat: 7.812,
        lng: 5.5,
      },
      {
        id: 'near',
        lat: 7.8065,
        lng: 5.4952,
      },
      {
        id: 'mid',
        lat: 7.808,
        lng: 5.496,
      },
    ];

    const sorted = sortNearbyBuildings(origin, buildings);

    expect(sorted.map((building) => building.id)).toEqual([
      'near',
      'mid',
      'far',
    ]);
  });

  it('ignores a building without coordinates', () => {
    const origin = {
      lat: 7.806,
      lng: 5.495,
    };
    const buildings = [
      {
        id: 'mapped',
        lat: 7.8065,
        lng: 5.4952,
      },
      {
        id: 'unmapped',
        lat: null,
        lng: null,
      },
    ];

    const sorted = sortNearbyBuildings(origin, buildings);

    expect(sorted.map((building) => building.id)).toEqual([
      'mapped',
    ]);
  });

  it('reports a bearing between 0 and 360 degrees', () => {
    const from = {
      lat: 7.806,
      lng: 5.495,
    };
    const to = {
      lat: 7.807,
      lng: 5.495,
    };

    const bearing = bearingInDegrees(from, to);

    expect(bearing).toBeGreaterThanOrEqual(0);
    expect(bearing).toBeLessThan(360);
  });

  it('measures the distance from a point to a route polyline', () => {
    const route = [
      {
        lat: 7.806,
        lng: 5.494,
      },
      {
        lat: 7.806,
        lng: 5.495,
      },
    ];
    const onTrail = distanceToPolylineMetres({
      lat: 7.806,
      lng: 5.4945,
    }, route);
    const offTrail = distanceToPolylineMetres({
      lat: 7.8065,
      lng: 5.4945,
    }, route);

    expect(onTrail).toBeLessThan(1);
    expect(offTrail).toBeGreaterThan(30);
    expect(offTrail).toBeLessThan(80);
  });

  it('adds up the length of a route polyline in metres', () => {
    const route = [
      {
        lat: 7.806,
        lng: 5.494,
      },
      {
        lat: 7.806,
        lng: 5.495,
      },
      {
        lat: 7.807,
        lng: 5.495,
      },
    ];

    expect(polylineLengthMetres([])).toBe(0);
    expect(polylineLengthMetres([route[0]])).toBe(0);
    expect(polylineLengthMetres(route)).toBeGreaterThan(180);
    expect(polylineLengthMetres(route)).toBeLessThan(240);
  });
});

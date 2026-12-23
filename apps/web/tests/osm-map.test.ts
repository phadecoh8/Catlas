import {
  afterEach,
  describe,
  expect,
  it,
} from 'vitest';
import {
  CAMPUS_REFERENCE_COORDINATE,
  DEFAULT_COORDINATE_MAP_VIEW,
  DEFAULT_OSM_TILE_URL,
  OSM_ATTRIBUTION,
  getOsmTileUrl,
  roundCoordinate,
} from '@/lib/osm-map';

const originalTileUrl = process.env.NEXT_PUBLIC_OSM_TILE_URL;

afterEach(() => {
  if (originalTileUrl === undefined) {
    delete process.env.NEXT_PUBLIC_OSM_TILE_URL;
    return;
  }

  process.env.NEXT_PUBLIC_OSM_TILE_URL = originalTileUrl;
});

describe('osm map helpers', () => {
  it('falls back to the public OSM tile URL when none is set', () => {
    delete process.env.NEXT_PUBLIC_OSM_TILE_URL;

    expect(getOsmTileUrl()).toBe(DEFAULT_OSM_TILE_URL);
  });

  it('uses the configured tile provider URL when set', () => {
    process.env.NEXT_PUBLIC_OSM_TILE_URL =
      'https://tiles.example.test/{z}/{x}/{y}.png';

    expect(getOsmTileUrl()).toBe(
      'https://tiles.example.test/{z}/{x}/{y}.png',
    );
  });

  it('rounds picked coordinates to six decimal places', () => {
    expect(roundCoordinate(7.12345678)).toBe(7.123457);
    expect(roundCoordinate(5.5000001)).toBe(5.5);
  });

  it('keeps the OpenStreetMap attribution visible', () => {
    expect(OSM_ATTRIBUTION).toContain('OpenStreetMap');
    expect(OSM_ATTRIBUTION).toContain('openstreetmap.org/copyright');
  });

  it('centres on the FUOYE Ikole campus coordinate by default', () => {
    expect(CAMPUS_REFERENCE_COORDINATE).toEqual({
      lat: 7.7915,
      lng: 5.5087,
    });
    expect(DEFAULT_COORDINATE_MAP_VIEW).toMatchObject(
      CAMPUS_REFERENCE_COORDINATE,
    );
  });
});

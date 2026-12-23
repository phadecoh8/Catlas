export const DEFAULT_OSM_TILE_URL =
  'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

export const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">' +
  'OpenStreetMap</a> contributors';

export const CAMPUS_REFERENCE_COORDINATE = {
  lat: 7.7915,
  lng: 5.5087,
};

export const DEFAULT_COORDINATE_MAP_VIEW = {
  lat: CAMPUS_REFERENCE_COORDINATE.lat,
  lng: CAMPUS_REFERENCE_COORDINATE.lng,
  zoom: 15,
};

export function getOsmTileUrl(): string {
  const configured = process.env.NEXT_PUBLIC_OSM_TILE_URL?.trim();

  return configured || DEFAULT_OSM_TILE_URL;
}

export function roundCoordinate(value: number): number {
  return Number(value.toFixed(6));
}

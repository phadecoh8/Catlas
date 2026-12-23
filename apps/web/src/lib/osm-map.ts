export const DEFAULT_OSM_TILE_URL =
  'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

export const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">' +
  'OpenStreetMap</a> contributors';

export const DEFAULT_COORDINATE_MAP_VIEW = {
  lat: 7.806,
  lng: 5.495,
  zoom: 15,
};

export function getOsmTileUrl(): string {
  const configured = process.env.NEXT_PUBLIC_OSM_TILE_URL?.trim();

  return configured || DEFAULT_OSM_TILE_URL;
}

export function roundCoordinate(value: number): number {
  return Number(value.toFixed(6));
}

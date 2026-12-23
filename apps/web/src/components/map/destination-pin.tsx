import type {
  DivIcon,
} from 'leaflet';

type LeafletModule = typeof import('leaflet');

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll('\'', '&#39;');
}

export function createDestinationPin(
  leaflet: LeafletModule,
  label: string,
): DivIcon {
  const safeLabel = escapeHtml(label.trim() || 'Destination');

  return leaflet.divIcon({
    className: 'destination-pin-icon',
    html:
      '<span class="destination-pin-marker" role="img" '
      + `aria-label="${safeLabel}">`
      + '<span class="destination-pin-head"></span>'
      + '</span>',
    iconSize: [
      34,
      44,
    ],
    iconAnchor: [
      17,
      42,
    ],
  });
}

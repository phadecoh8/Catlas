import type {
  DivIcon,
} from 'leaflet';

type LeafletModule = typeof import('leaflet');

type CampusPinOptions = {
  label: string;
  kind: 'building' | 'location';
  selected?: boolean;
};

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll('\'', '&#39;');
}

export function createCampusPin(
  leaflet: LeafletModule,
  options: CampusPinOptions,
): DivIcon {
  const safeLabel = escapeHtml(options.label.trim() || 'Campus place');
  const className = [
    'campus-pin-icon',
    `campus-pin-${options.kind}`,
    options.selected ? 'is-selected' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return leaflet.divIcon({
    className,
    html:
      '<span class="campus-pin-marker" role="img" '
      + `aria-label="${safeLabel}">`
      + '<span class="campus-pin-head"></span>'
      + '</span>',
    iconSize: [
      32,
      40,
    ],
    iconAnchor: [
      16,
      38,
    ],
  });
}

import type {
  DivIcon,
} from 'leaflet';

type LeafletModule = typeof import('leaflet');

type CampusPinOptions = {
  label: string;
  names?: readonly string[];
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
  const candidateNames = options.names?.length
    ? options.names
    : [
      options.label,
    ];
  const visibleNames = candidateNames
    .map((name) => {
      return name.trim();
    })
    .filter(Boolean);

  if (visibleNames.length === 0) {
    visibleNames.push('Campus place');
  }

  const safeLabel = escapeHtml(visibleNames.join(', '));
  const labelsHtml = visibleNames
    .map((name) => {
      return `<span class="campus-pin-label-line">${escapeHtml(name)}</span>`;
    })
    .join('');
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
      + `<span class="campus-pin-label">${labelsHtml}</span>`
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

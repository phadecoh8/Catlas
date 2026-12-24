const LAGOS_TIME_ZONE = 'Africa/Lagos';

export function formatLagosDateTime(value: string): string {
  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return '';
  }

  return new Intl.DateTimeFormat('en-GB', {
    timeZone: LAGOS_TIME_ZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatLagosTime(value: string): string {
  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return '';
  }

  return new Intl.DateTimeFormat('en-GB', {
    timeZone: LAGOS_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatLagosLongDate(value: Date | string): string {
  const date = typeof value === 'string'
    ? new Date(value)
    : value;

  if (!Number.isFinite(date.getTime())) {
    return '';
  }

  return new Intl.DateTimeFormat('en-GB', {
    timeZone: LAGOS_TIME_ZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(date);
}

export function formatLagosDay(value: string): {
  day: string;
  month: string;
  dateTime: string;
} {
  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return {
      day: '--',
      month: '',
      dateTime: '',
    };
  }

  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: LAGOS_TIME_ZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).formatToParts(date);
  const lookup = new Map(
    parts.map((part) => {
      return [
        part.type,
        part.value,
      ];
    }),
  );

  return {
    day: lookup.get('day') ?? '--',
    month: (lookup.get('month') ?? '').toUpperCase(),
    dateTime: `${lookup.get('year') ?? ''}-${lookup.get('month') ?? ''}-${lookup.get('day') ?? ''}`,
  };
}

export function lagosDateKey(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: LAGOS_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function toLagosIsoFromLocalInput(value: string): string | null {
  const trimmed = value.trim();

  if (!trimmed) {
    return null;
  }

  const parsed = new Date(`${trimmed}:00+01:00`);

  if (!Number.isFinite(parsed.getTime())) {
    return null;
  }

  return parsed.toISOString();
}

export function toLagosLocalInput(value: string | null): string {
  if (!value) {
    return '';
  }

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return '';
  }

  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: LAGOS_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const lookup = new Map(
    parts.map((part) => {
      return [
        part.type,
        part.value,
      ];
    }),
  );

  return [
    lookup.get('year'),
    lookup.get('month'),
    lookup.get('day'),
  ].join('-') + `T${lookup.get('hour')}:${lookup.get('minute')}`;
}

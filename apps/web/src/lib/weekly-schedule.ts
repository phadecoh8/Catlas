import {
  z,
} from 'zod';

export const WEEKDAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

export const weeklyScheduleEntrySchema = z.object({
  dayOfWeek: z.number()
    .int()
    .min(1)
    .max(7),
  courseCode: z.string()
    .trim()
    .min(1)
    .max(30),
  courseTitle: z.string()
    .trim()
    .min(1)
    .max(160),
  venue: z.string()
    .trim()
    .min(1)
    .max(160),
  startTime: z.string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  endTime: z.string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .nullable(),
  notes: z.string()
    .trim()
    .max(2000),
})
  .refine((entry) => {
    return !entry.endTime || entry.endTime > entry.startTime;
  }, {
    message: 'The class must end after it starts.',
    path: [
      'endTime',
    ],
  });

export const weeklyScheduleSchema = z.array(weeklyScheduleEntrySchema)
  .max(100);

export type WeeklyScheduleEntry = z.infer<typeof weeklyScheduleEntrySchema>;

export type UpcomingWeeklyClass = {
  entry: WeeklyScheduleEntry;
  startsAt: string;
};

function getLagosParts(date: Date): Record<string, string> {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Lagos',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  return Object.fromEntries(
    parts.map((part) => {
      return [
        part.type,
        part.value,
      ];
    }),
  );
}

export function getUpcomingWeeklyClass(
  entries: WeeklyScheduleEntry[],
  now: Date,
): UpcomingWeeklyClass | null {
  const parts = getLagosParts(now);
  const year = Number(parts.year);
  const month = Number(parts.month);
  const day = Number(parts.day);
  const currentTime = `${parts.hour}:${parts.minute}`;
  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Africa/Lagos',
    weekday: 'long',
  }).format(now);
  const currentDay = WEEKDAY_NAMES.findIndex((dayName) => {
    return dayName === weekday;
  }) + 1;
  const candidates = entries.map((entry) => {
    let daysUntil = (entry.dayOfWeek - currentDay + 7) % 7;

    if (daysUntil === 0 && entry.startTime <= currentTime) {
      daysUntil = 7;
    }

    const [hour, minute] = entry.startTime.split(':')
      .map(Number);
    const startsAt = new Date(Date.UTC(
      year,
      month - 1,
      day + daysUntil,
      hour - 1,
      minute,
    )).toISOString();

    return {
      entry,
      startsAt,
    };
  })
    .sort((first, second) => {
      return Date.parse(first.startsAt) - Date.parse(second.startsAt);
    });

  const upcoming = candidates[0];

  return upcoming
    ? {
      entry: upcoming.entry,
      startsAt: upcoming.startsAt,
    }
    : null;
}

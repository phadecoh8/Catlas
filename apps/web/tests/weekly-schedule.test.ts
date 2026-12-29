import {
  describe,
  expect,
  it,
} from 'vitest';
import {
  parseWeeklyScheduleCsv,
} from '@/lib/admin/weekly-schedule';
import {
  getUpcomingWeeklyClass,
  type WeeklyScheduleEntry,
} from '@/lib/weekly-schedule';

describe('parseWeeklyScheduleCsv', () => {
  it('parses valid weekly class rows', () => {
    const result = parseWeeklyScheduleCsv([
      'day,course_code,course_title,venue,start_time,end_time,notes',
      'Monday,CSC 101,Introduction to Computing,Room 12,09:00,11:00,Bring notes',
    ].join('\n'));

    expect(result.errors).toEqual([]);
    expect(result.entries).toEqual([
      {
        dayOfWeek: 1,
        courseCode: 'CSC 101',
        courseTitle: 'Introduction to Computing',
        venue: 'Room 12',
        startTime: '09:00',
        endTime: '11:00',
        notes: 'Bring notes',
      },
    ]);
  });

  it('rejects the entire upload when a row has an invalid time range', () => {
    const result = parseWeeklyScheduleCsv([
      'day,course_code,course_title,venue,start_time,end_time,notes',
      'Monday,CSC 101,Introduction to Computing,Room 12,11:00,09:00,',
    ].join('\n'));

    expect(result.entries).toEqual([]);
    expect(result.errors).toEqual([
      'Row 2: check the course, venue, time and notes fields.',
    ]);
  });
});

describe('getUpcomingWeeklyClass', () => {
  it('chooses the next class using Africa/Lagos weekday and time', () => {
    const entries: WeeklyScheduleEntry[] = [
      {
        dayOfWeek: 2,
        courseCode: 'CSC 101',
        courseTitle: 'Earlier today',
        venue: 'Room 1',
        startTime: '08:00',
        endTime: '09:00',
        notes: '',
      },
      {
        dayOfWeek: 3,
        courseCode: 'CSC 102',
        courseTitle: 'Next class',
        venue: 'Room 2',
        startTime: '09:00',
        endTime: '10:00',
        notes: '',
      },
    ];

    const upcoming = getUpcomingWeeklyClass(
      entries,
      new Date('2026-12-29T07:30:00.000Z'),
    );

    expect(upcoming).toEqual({
      entry: entries[1],
      startsAt: '2026-12-30T08:00:00.000Z',
    });
  });
});

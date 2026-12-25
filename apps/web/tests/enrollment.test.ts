import {
  describe, expect, it,
} from 'vitest';
import {
  parseStudentListCsv,
  profileMatchesEntry,
} from '@/lib/admin/enrollment';

describe('student list CSV parsing', () => {
  it('reads required and optional columns with aliases', () => {
    const result = parseStudentListCsv(
      'faculty,department,level,last_name,firstname,jamb,matric,' +
      'email\r\n' +
      'Engineering,Mechanical Engineering,300,Obi,Ada,' +
      'JAMB001,CAT/001,Ada@Example.com\r\n',
    );

    expect(result.missingColumns).toEqual([]);
    expect(result.errors).toEqual([]);
    expect(result.rows).toEqual([
      {
        rowNumber: 2,
        facultyName: 'Engineering',
        departmentName: 'Mechanical Engineering',
        level: 300,
        surname: 'Obi',
        firstName: 'Ada',
        email: 'Ada@Example.com',
        jambRegNo: 'JAMB001',
        matricNo: 'CAT/001',
      },
    ]);
  });

  it('reports missing required columns', () => {
    const result = parseStudentListCsv(
      'faculty,department,level,surname\r\nEngineering,Mechanical,300,Obi',
    );

    expect(result.missingColumns).toEqual(['first_name']);
    expect(result.rows).toEqual([]);
  });

  it('rejects invalid level and email rows with row numbers', () => {
    const result = parseStudentListCsv(
      'faculty,department,level,surname,first_name,email\r\n' +
      'Engineering,Mechanical,350,Obi,Ada,\r\n' +
      'Engineering,Mechanical,300,Obi,Ada,not-an-email\r\n',
    );

    expect(result.rows).toEqual([]);
    expect(result.errors).toHaveLength(2);
    expect(result.errors[0]).toContain('Row 2');
    expect(result.errors[1]).toContain('Row 3');
  });

  it('handles quoted fields and empty files', () => {
    const quoted = parseStudentListCsv(
      'faculty,department,level,surname,first_name\r\n' +
      '"Engineering","Mechanical, Engineering",300,"Obi","Ada"\r\n',
    );
    const empty = parseStudentListCsv('\r\n');

    expect(quoted.rows[0]).toMatchObject({
      departmentName: 'Mechanical, Engineering',
      surname: 'Obi',
      firstName: 'Ada',
    });
    expect(empty.rows).toEqual([]);
    expect(empty.missingColumns.length).toBeGreaterThan(0);
  });
});

describe('student list matching', () => {
  const entry = {
    id: 'entry-1',
    school_id: 'school-1',
    department_id: 'department-1',
    level: 300,
    surname: 'Obi',
    first_name: 'Ada',
    email: 'ada@example.com',
    jamb_reg_no: 'JAMB001',
    matric_no: 'CAT/001',
  };
  const profile = {
    id: 'student-1',
    school_id: 'school-1',
    faculty_id: 'faculty-1',
    department_id: 'department-1',
    level: 300,
    surname: 'Obi',
    first_name: 'Ada',
    jamb_reg_no: 'jamb001',
    matric_no: 'cat/001',
    email: 'ada@example.com',
  };

  it('matches by email, JAMB number, matric number or name scope', () => {
    expect(profileMatchesEntry(profile, entry)).toBe(true);
    expect(profileMatchesEntry({
      ...profile,
      email: null,
    }, entry)).toBe(true);
    expect(profileMatchesEntry({
      ...profile,
      email: null,
      jamb_reg_no: 'jamb001',
    }, {
      ...entry,
      email: null,
    })).toBe(true);
    expect(profileMatchesEntry({
      ...profile,
      email: null,
      jamb_reg_no: null,
      matric_no: null,
    }, {
      ...entry,
      email: null,
      jamb_reg_no: null,
      matric_no: null,
    })).toBe(true);
  });

  it('does not match a different student in another scope', () => {
    expect(profileMatchesEntry({
      ...profile,
      email: 'other@example.com',
      jamb_reg_no: 'JAMB999',
      matric_no: 'CAT/999',
      level: 400,
    }, entry)).toBe(false);
  });
});

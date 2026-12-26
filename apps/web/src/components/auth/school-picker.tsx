'use client';

import {
  BookOpen,
  Building2,
  GraduationCap,
} from 'lucide-react';
import {
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  AuthSelectField,
} from '@/components/auth/auth-select-field';
import {
  authErrorClass,
} from '@/components/auth/auth-field-styles';

type School = {
  id: string;
  name: string;
};

type Faculty = School & {
  school_id: string;
};

type Department = Faculty & {
  faculty_id: string;
};

type SchoolPickerProps = {
  schoolId: string;
  facultyId: string;
  departmentId: string;
  onSchoolChange: (value: string) => void;
  onFacultyChange: (value: string) => void;
  onDepartmentChange: (value: string) => void;
};

export function SchoolPicker({
  schoolId,
  facultyId,
  departmentId,
  onSchoolChange,
  onFacultyChange,
  onDepartmentChange,
}: SchoolPickerProps) {
  const [schools, setSchools] = useState<School[]>([]);
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadSchools() {
      try {
        const response = await fetch('/api/auth/schools', {
          cache: 'no-store',
        });
        const result = (await response.json()) as {
          schools?: School[];
          faculties?: Faculty[];
          departments?: Department[];
          error?: string;
        };

        if (!response.ok) {
          throw new Error(result.error);
        }

        if (!active) return;
        setSchools(result.schools ?? []);
        setFaculties(result.faculties ?? []);
        setDepartments(result.departments ?? []);
      } catch {
        if (active) {
          setLoadError('School options are unavailable right now.');
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void loadSchools();
    return () => {
      active = false;
    };
  }, []);

  const filteredFaculties = useMemo(
    () => faculties.filter((faculty) => faculty.school_id === schoolId),
    [faculties, schoolId],
  );
  const filteredDepartments = useMemo(
    () => departments.filter((department) => (
      department.faculty_id === facultyId &&
      department.school_id === schoolId
    )),
    [departments, facultyId, schoolId],
  );

  return (
    <>
      <AuthSelectField
        autoComplete="organization"
        icon={(
          <Building2
            aria-hidden="true"
            className="size-lg"
          />
        )}
        id="signup-school"
        label="School"
        onChange={(event) => onSchoolChange(event.target.value)}
        required
        value={schoolId}
      >
        <option value="">
          {isLoading ? 'Loading schools...' : 'Choose your school'}
        </option>
        {schools.map((school) => {
          return (
            <option
              key={school.id}
              value={school.id}
            >
              {school.name}
            </option>
          );
        })}
      </AuthSelectField>

      <AuthSelectField
        icon={(
          <GraduationCap
            aria-hidden="true"
            className="size-lg"
          />
        )}
        id="signup-faculty"
        label="Faculty"
        onChange={(event) => onFacultyChange(event.target.value)}
        required
        value={facultyId}
      >
        <option value="">Choose your faculty</option>
        {filteredFaculties.map((faculty) => {
          return (
            <option
              key={faculty.id}
              value={faculty.id}
            >
              {faculty.name}
            </option>
          );
        })}
      </AuthSelectField>

      <AuthSelectField
        icon={(
          <BookOpen
            aria-hidden="true"
            className="size-lg"
          />
        )}
        id="signup-department"
        label="Department"
        onChange={(event) => onDepartmentChange(event.target.value)}
        required
        value={departmentId}
      >
        <option value="">Choose your department</option>
        {filteredDepartments.map((department) => {
          return (
            <option
              key={department.id}
              value={department.id}
            >
              {department.name}
            </option>
          );
        })}
      </AuthSelectField>

      {loadError ? (
        <p
          className={authErrorClass}
          role="alert"
        >
          {loadError}
        </p>
      ) : null}

      {!loadError && !isLoading && schools.length === 0 ? (
        <p className="text-xs leading-relaxed text-auth-muted">
          No active schools were returned. Check that this app uses the same
          Supabase project where the school was added, and that its school row
          is active.
        </p>
      ) : null}
    </>
  );
}

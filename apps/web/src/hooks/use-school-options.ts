'use client';

import {
  useEffect,
  useState,
} from 'react';

export type SchoolOption = {
  id: string;
  name: string;
};

export type SchoolOptionsState = {
  schools: SchoolOption[];
  status: 'loading' | 'ready' | 'error';
  error: string;
};

type SchoolsPayload = {
  schools?: Array<{
    id?: unknown;
    name?: unknown;
  }>;
  error?: unknown;
};

function readSchools(payload: unknown): SchoolOption[] {
  if (typeof payload !== 'object' || payload === null) {
    return [];
  }

  const {
    schools,
  } = payload as SchoolsPayload;

  if (!Array.isArray(schools)) {
    return [];
  }

  const options: SchoolOption[] = [];

  for (const school of schools) {
    if (
      typeof school?.id === 'string'
      && typeof school.name === 'string'
      && school.id.trim()
      && school.name.trim()
    ) {
      options.push({
        id: school.id,
        name: school.name,
      });
    }
  }

  return options;
}

export function useSchoolOptions(): SchoolOptionsState {
  const [schools, setSchools] = useState<SchoolOption[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading',
  );
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadSchools() {
      try {
        const response = await fetch('/api/auth/schools', {
          cache: 'no-store',
        });
        const result: unknown = await response.json()
          .catch(() => null);

        if (!response.ok) {
          const message = typeof result === 'object' && result !== null
            ? (result as SchoolsPayload).error
            : null;

          throw new Error(
            typeof message === 'string'
              ? message
              : 'School options are unavailable right now.',
          );
        }

        if (!active) {
          return;
        }

        setSchools(readSchools(result));
        setStatus('ready');
      } catch {
        if (!active) {
          return;
        }

        setError('School options are unavailable right now.');
        setStatus('error');
      }
    }

    void loadSchools();

    return () => {
      active = false;
    };
  }, []);

  return {
    schools,
    status,
    error,
  };
}

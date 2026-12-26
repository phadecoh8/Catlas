'use client';

import {
  ValidatedForm,
} from '@/components/ui/validated-form';

import {
  OptionMenuSelect,
} from '@/components/ui/option-menu-select';

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import {
  Copy, KeyRound, UserPlus,
} from 'lucide-react';
import {
  FounderPageLayout,
} from '@/components/admin/founder-page-layout';
import {
  RoleAdminPageLayout,
  type AdminRoleKey,
} from '@/components/admin/role-admin-shell';
import {
  EmailField,
} from '@/components/auth/password-fields';

export type AccountParentRole =
  | 'founder'
  | 'school'
  | 'faculty'
  | 'hod';

type AccountRole =
  | 'school'
  | 'faculty'
  | 'hod'
  | 'class_governor';

type Account = {
  id: string;
  role: string;
  name: string;
  firstName: string;
  surname: string;
  phone: string;
  level: number | null;
  school: string;
  faculty: string;
  department: string;
  mustChangePassword: boolean;
  createdAt: string;
};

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

type CreatedCredential = {
  email: string;
  temporaryPassword: string;
  name: string;
  role: string;
};

type AccountScope = {
  schoolId?: string | null;
  facultyId?: string | null;
  departmentId?: string | null;
};

const CHILD_ROLE_BY_PARENT: Record<AccountParentRole, AccountRole> = {
  founder: 'school',
  school: 'faculty',
  faculty: 'hod',
  hod: 'class_governor',
};

const SHELL_ROLE_BY_PARENT: Record<
  Exclude<AccountParentRole, 'founder'>,
  AdminRoleKey
> = {
  school: 'school',
  faculty: 'faculty',
  hod: 'department',
};

const ROLE_LABELS: Record<string, string> = {
  founder: 'Founder',
  school: 'School',
  faculty: 'Faculty',
  hod: 'HOD',
  class_governor: 'Class governor',
};

const SUBTITLES: Record<AccountParentRole, string> = {
  founder: 'Create School dashboard accounts and share their one-time temporary password.',
  school: 'Create Faculty dashboard accounts and share their one-time temporary password.',
  faculty: 'Create HOD dashboard accounts and share their one-time temporary password.',
  hod: 'Create class governor accounts and share their one-time temporary password.',
};

const LEVELS = [
  100,
  200,
  300,
  400,
  500,
  600,
  700,
  800,
];

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en-NG', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Africa/Lagos',
  }).format(new Date(value));
}

export function AccountCreateForm({
  parentRole,
  previewMode = false,
  scope = {
  },
}: {
  parentRole: AccountParentRole;
  previewMode?: boolean;
  scope?: AccountScope;
}) {
  const role = CHILD_ROLE_BY_PARENT[parentRole];
  const fixedSchoolId = scope.schoolId ?? '';
  const fixedFacultyId = scope.facultyId ?? '';
  const fixedDepartmentId = scope.departmentId ?? '';
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [schools, setSchools] = useState<School[]>([]);
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [firstName, setFirstName] = useState('');
  const [surname, setSurname] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [schoolId, setSchoolId] = useState(fixedSchoolId);
  const [facultyId, setFacultyId] = useState(fixedFacultyId);
  const [departmentId, setDepartmentId] = useState(fixedDepartmentId);
  const [level, setLevel] = useState('');
  const [loadError, setLoadError] = useState('');
  const [formError, setFormError] = useState('');
  const [isLoading, setIsLoading] = useState(!previewMode);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdCredential, setCreatedCredential] =
    useState<CreatedCredential | null>(null);
  const [copied, setCopied] = useState(false);

  const loadAccounts = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/accounts', {
        cache: 'no-store',
      });
      const result = (await response.json()
        .catch(() => null)) as {
          accounts?: Account[];
          error?: {
            message?: string;
          };
        } | null;

      if (!response.ok) {
        setLoadError(
          result?.error?.message ?? 'We could not load admin accounts.',
        );
        return;
      }

      setAccounts(result?.accounts ?? []);
      setLoadError('');
    } catch {
      setLoadError('We could not load admin accounts.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (previewMode) {
      return;
    }

    let active = true;

    async function loadOptions() {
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
      }
    }

    void loadOptions();
    void loadAccounts();

    return () => {
      active = false;
    };
  }, [loadAccounts, previewMode]);

  const filteredFaculties = useMemo(
    () => faculties.filter((faculty) => faculty.school_id === schoolId),
    [faculties, schoolId],
  );
  const filteredDepartments = useMemo(
    () => departments.filter((department) => (
      department.faculty_id === facultyId
      && department.school_id === schoolId
    )),
    [departments, facultyId, schoolId],
  );

  function resetForm() {
    setFirstName('');
    setSurname('');
    setPhone('');
    setEmail('');
    setLevel('');
    setSchoolId(fixedSchoolId);
    setFacultyId(fixedFacultyId);
    setDepartmentId(fixedDepartmentId);

    if (parentRole === 'founder') {
      setSchoolId('');
    } else if (parentRole === 'school') {
      setFacultyId('');
    } else if (parentRole === 'faculty') {
      setDepartmentId('');
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError('');
    setCopied(false);
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/admin/accounts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          firstName,
          surname,
          phone,
          email,
          role,
          schoolId: schoolId || null,
          facultyId: facultyId || null,
          departmentId: departmentId || null,
          level: role === 'class_governor' ? Number(level) : null,
        }),
      });
      const result = (await response.json()
        .catch(() => null)) as {
          temporaryPassword?: string;
          account?: {
            firstName?: string;
            surname?: string;
            role?: string;
          };
          error?: {
            message?: string;
          };
        } | null;

      if (!response.ok || !result?.temporaryPassword) {
        setFormError(
          result?.error?.message
          ?? 'We could not create the account. Check the details and try again.',
        );
        return;
      }

      setCreatedCredential({
        email,
        temporaryPassword: result.temporaryPassword,
        name: [
          result.account?.firstName ?? firstName,
          result.account?.surname ?? surname,
        ]
          .filter(Boolean)
          .join(' '),
        role: result.account?.role ?? role,
      });
      resetForm();
      await loadAccounts();
    } catch {
      setFormError(
        'Account creation is unavailable right now. Try again shortly.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function copyCredential() {
    if (!createdCredential) {
      return;
    }

    try {
      await navigator.clipboard.writeText(
        `Email: ${createdCredential.email}\nTemporary password: ${createdCredential.temporaryPassword}`,
      );
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const content = (
    <>
      {createdCredential ? (
        <section
          aria-labelledby="temporary-password-heading"
          className="mt-8 rounded-xl border border-[var(--color-primary)] bg-[var(--color-surface)] p-5"
        >
          <div className="flex items-start gap-3">
            <KeyRound
              aria-hidden="true"
              className="mt-1 h-5 w-5 shrink-0 text-[var(--color-primary)]"
            />
            <div className="min-w-0 flex-1">
              <h2
                className="font-[var(--font-heading)] text-xl font-bold"
                id="temporary-password-heading"
              >
                Save the temporary password now
              </h2>
              <p className="mt-2 text-sm text-[var(--color-muted)]">
                This password is shown once and is not stored. Share it
                securely with {createdCredential.name} (
                {ROLE_LABELS[createdCredential.role]
                  ?? createdCredential.role}
                ). They must change it at first login.
              </p>
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                <div className="rounded-lg border border-[var(--color-border)] p-3">
                  <dt className="text-[var(--color-muted)]">Email</dt>
                  <dd className="mt-1 break-all font-semibold">
                    {createdCredential.email}
                  </dd>
                </div>
                <div className="rounded-lg border border-[var(--color-border)] p-3">
                  <dt className="text-[var(--color-muted)]">
                    Temporary password
                  </dt>
                  <dd className="mt-1 break-all font-mono font-semibold">
                    {createdCredential.temporaryPassword}
                  </dd>
                </div>
              </dl>
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  className="inline-flex min-h-10 items-center gap-2 rounded-md bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white"
                  onClick={() => void copyCredential()}
                  type="button"
                >
                  <Copy aria-hidden="true" className="h-4 w-4" />
                  {copied ? 'Copied' : 'Copy details'}
                </button>
                <button
                  className="min-h-10 rounded-md border border-[var(--color-border)] px-4 py-2 text-sm font-semibold hover:bg-[var(--color-bg)]"
                  onClick={() => setCreatedCredential(null)}
                  type="button"
                >
                  I have saved it
                </button>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {previewMode ? (
        <p className="mt-8 rounded-lg border border-[var(--color-border)] p-6 text-sm text-[var(--color-muted)]">
          Account management is not loaded in dashboard preview mode.
        </p>
      ) : (
        <div className="mt-8 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.8fr)]">
          <section className="overflow-x-auto rounded-xl border border-[var(--color-border)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-4 py-3">
              <h2 className="font-[var(--font-heading)] text-xl font-bold">
                Dashboard accounts
              </h2>
              <span className="text-sm text-[var(--color-muted)]">
                {isLoading
                  ? 'Loading...'
                  : `${accounts.length} ${accounts.length === 1 ? 'account' : 'accounts'}`}
              </span>
            </div>
            {loadError ? (
              <p
                className="p-5 text-sm text-[var(--color-error-text)]"
                role="alert"
              >
                {loadError}
              </p>
            ) : accounts.length === 0 && !isLoading ? (
              <p className="p-6 text-sm text-[var(--color-muted)]">
                No dashboard accounts have been created yet.
              </p>
            ) : (
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                <thead className="bg-[var(--color-surface)] text-[var(--color-muted)]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Name</th>
                    <th className="px-4 py-3 font-semibold">Role</th>
                    <th className="px-4 py-3 font-semibold">School</th>
                    <th className="px-4 py-3 font-semibold">Scope</th>
                    <th className="px-4 py-3 font-semibold">Password</th>
                    <th className="px-4 py-3 font-semibold">Created</th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((account) => (
                    <tr
                      className="border-t border-[var(--color-border)]"
                      key={account.id}
                    >
                      <td className="px-4 py-3">
                        <p className="font-semibold">{account.name}</p>
                        <p className="text-xs text-[var(--color-muted)]">
                          {account.phone || 'No phone'}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        {ROLE_LABELS[account.role] ?? account.role}
                      </td>
                      <td className="px-4 py-3">{account.school || '-'}</td>
                      <td className="px-4 py-3">
                        {[
                          account.faculty,
                          account.department,
                          account.level ? `${account.level} level` : '',
                        ]
                          .filter(Boolean)
                          .join(' / ') || '-'}
                      </td>
                      <td className="px-4 py-3">
                        {account.mustChangePassword
                          ? 'Temporary password'
                          : 'Active'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {formatDate(account.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <UserPlus
                aria-hidden="true"
                className="h-5 w-5 text-[var(--color-primary)]"
              />
              <h2 className="font-[var(--font-heading)] text-xl font-bold">
                Create an account
              </h2>
            </div>
            <ValidatedForm className="mt-5 grid gap-4" onSubmit={handleSubmit}>
              <div className="grid gap-4 sm:grid-cols-2">
                <label
                  className="admin-login-field"
                  htmlFor="account-first-name"
                >
                  First name
                  <input
                    autoComplete="off"
                    id="account-first-name"
                    onChange={(event) => setFirstName(event.target.value)}
                    required
                    value={firstName}
                  />
                </label>
                <label
                  className="admin-login-field"
                  htmlFor="account-surname"
                >
                  Surname
                  <input
                    autoComplete="off"
                    id="account-surname"
                    onChange={(event) => setSurname(event.target.value)}
                    required
                    value={surname}
                  />
                </label>
              </div>
              <label
                className="admin-login-field"
                htmlFor="account-phone"
              >
                Phone number
                <input
                  autoComplete="off"
                  id="account-phone"
                  onChange={(event) => setPhone(event.target.value)}
                  required
                  type="tel"
                  value={phone}
                />
              </label>
              <EmailField
                autoComplete="off"
                id="account-email"
                label="Email"
                onChange={(event) => setEmail(event.target.value)}
                required
                value={email}
              />
              <div className="rounded-md border border-[var(--color-border)] px-3 py-2 text-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">
                  Role
                </p>
                <p className="mt-1 font-semibold">{ROLE_LABELS[role]}</p>
              </div>
              {parentRole === 'founder' ? (
                <label
                  className="admin-login-field"
                  htmlFor="account-school"
                >
                  School
                  <OptionMenuSelect
                    id="account-school"
                    onChange={(event) => setSchoolId(event.target.value)}
                    required
                    value={schoolId}
                  >
                    <option value="">Choose a school</option>
                    {schools.map((school) => (
                      <option key={school.id} value={school.id}>
                        {school.name}
                      </option>
                    ))}
                  </OptionMenuSelect>
                </label>
              ) : null}
              {parentRole === 'school' ? (
                <label
                  className="admin-login-field"
                  htmlFor="account-faculty"
                >
                  Faculty
                  <OptionMenuSelect
                    id="account-faculty"
                    onChange={(event) => setFacultyId(event.target.value)}
                    required
                    value={facultyId}
                  >
                    <option value="">Choose a faculty</option>
                    {filteredFaculties.map((faculty) => (
                      <option key={faculty.id} value={faculty.id}>
                        {faculty.name}
                      </option>
                    ))}
                  </OptionMenuSelect>
                </label>
              ) : null}
              {parentRole === 'faculty' ? (
                <label
                  className="admin-login-field"
                  htmlFor="account-department"
                >
                  Department
                  <OptionMenuSelect
                    id="account-department"
                    onChange={(event) => setDepartmentId(event.target.value)}
                    required
                    value={departmentId}
                  >
                    <option value="">Choose a department</option>
                    {filteredDepartments.map((department) => (
                      <option key={department.id} value={department.id}>
                        {department.name}
                      </option>
                    ))}
                  </OptionMenuSelect>
                </label>
              ) : null}
              {parentRole === 'hod' ? (
                <label
                  className="admin-login-field"
                  htmlFor="account-level"
                >
                  Level
                  <OptionMenuSelect
                    id="account-level"
                    onChange={(event) => setLevel(event.target.value)}
                    required
                    value={level}
                  >
                    <option value="">Choose a level</option>
                    {LEVELS.map((item) => (
                      <option key={item} value={item}>
                        {item} level
                      </option>
                    ))}
                  </OptionMenuSelect>
                </label>
              ) : null}

              {formError ? (
                <p className="admin-login-error" role="alert">
                  {formError}
                </p>
              ) : null}

              <button
                className="admin-login-submit"
                disabled={isSubmitting}
                type="submit"
              >
                {isSubmitting ? 'Creating...' : 'Create account'}
              </button>
            </ValidatedForm>
          </section>
        </div>
      )}
    </>
  );

  if (parentRole === 'founder') {
    return (
      <FounderPageLayout
        previewMode={previewMode}
        subtitle={SUBTITLES[parentRole]}
        title="Admin accounts"
      >
        {content}
      </FounderPageLayout>
    );
  }

  return (
    <RoleAdminPageLayout
      previewMode={previewMode}
      role={SHELL_ROLE_BY_PARENT[parentRole]}
      subtitle={SUBTITLES[parentRole]}
      title="Admin accounts"
    >
      {content}
    </RoleAdminPageLayout>
  );
}

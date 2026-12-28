'use client';

import {
  ValidatedForm,
} from '@/components/ui/validated-form';

import Link from 'next/link';
import {
  useRouter,
} from 'next/navigation';
import {
  GraduationCap,
} from 'lucide-react';
import {
  useState,
  type FormEvent,
} from 'react';
import {
  AuthShell,
} from '@/components/auth/auth-shell';
import {
  AuthSelectField,
} from '@/components/auth/auth-select-field';
import {
  AuthSubmitButton,
} from '@/components/auth/auth-submit-button';
import {
  SchoolPicker,
} from '@/components/auth/school-picker';
import {
  EmailField,
  PasswordField,
} from '@/components/auth/password-fields';
import {
  PASSWORD_POLICY_MESSAGE,
} from '@/lib/auth/password-policy';
import {
  GuestButton,
} from '@/components/auth/guest-button';
import {
  authErrorClass,
  authFieldLabelClass,
  authFieldWrapperClass,
  authFormClass,
  authInlineLinkClass,
  authInputClass,
  authNoteClass,
} from '@/components/auth/auth-field-styles';

type SignupResponse = {
  error?: string;
  message?: string;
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

export function SignupForm() {
  const router = useRouter();
  const [surname, setSurname] = useState('');
  const [firstName, setFirstName] = useState('');
  const [phone, setPhone] = useState('');
  const [schoolId, setSchoolId] = useState('');
  const [facultyId, setFacultyId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [level, setLevel] = useState('');
  const [jambRegNo, setJambRegNo] = useState('');
  const [matricNo, setMatricNo] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [consent, setConsent] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (step === 1) {
      setStep(2);
      setError('');
      return;
    }

    setError('');
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          surname,
          firstName,
          phone,
          schoolId,
          facultyId,
          departmentId,
          level: Number(level),
          jambRegNo: jambRegNo || undefined,
          matricNo: matricNo || undefined,
          email,
          password,
          consent,
        }),
      });

      const result = (await response.json()) as SignupResponse;
      if (!response.ok) {
        setError(result.error || 'We could not create the account.');
        return;
      }

      router.push(`/verify-email?email=${encodeURIComponent(email)}`);
    } catch {
      setError('Account creation is unavailable right now. Try again shortly.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthShell
      activeTab="signup"
      description={`Step ${step} of 2: ${step === 1 ? 'Your details' : 'Your school'}`}
      eyebrow="JOIN YOUR CAMPUS"
      title="Create your account"
      titleId="signup-heading"
    >
      <ValidatedForm
        className={authFormClass}
        onSubmit={handleSubmit}
      >
        {step === 1 ? (
          <>
            <div className="grid grid-cols-2 gap-md">
              <label
                className={authFieldWrapperClass}
                htmlFor="signup-first-name"
              >
                <span className={authFieldLabelClass}>
                  First name
                </span>
                <input
                  autoComplete="given-name"
                  className={authInputClass}
                  id="signup-first-name"
                  onChange={(event) => setFirstName(event.target.value)}
                  placeholder="First name"
                  required
                  value={firstName}
                />
              </label>
              <label
                className={authFieldWrapperClass}
                htmlFor="signup-surname"
              >
                <span className={authFieldLabelClass}>
                  Surname
                </span>
                <input
                  autoComplete="family-name"
                  className={authInputClass}
                  id="signup-surname"
                  onChange={(event) => setSurname(event.target.value)}
                  placeholder="Surname"
                  required
                  value={surname}
                />
              </label>
            </div>

            <label
              className={authFieldWrapperClass}
              htmlFor="signup-phone"
            >
              <span className={authFieldLabelClass}>
                Phone number
              </span>
              <input
                autoComplete="tel"
                className={authInputClass}
                id="signup-phone"
                onChange={(event) => setPhone(event.target.value)}
                placeholder="Phone number"
                required
                type="tel"
                value={phone}
              />
            </label>

            <EmailField
              autoComplete="email"
              id="signup-email"
              label="Email address"
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              required
              value={email}
              variant="auth"
            />

            <PasswordField
              autoComplete="new-password"
              help={PASSWORD_POLICY_MESSAGE}
              id="signup-password"
              label="Password"
              maxLength={8}
              minLength={6}
              onChange={(event) => setPassword(event.target.value)}
              pattern="(?=.*[A-Z])(?=.*[0-9])(?=.*[#$%&*!]).{6,8}"
              placeholder="6 to 8 characters"
              required
              value={password}
              variant="auth"
            />
          </>
        ) : (
          <>
            <SchoolPicker
              departmentId={departmentId}
              facultyId={facultyId}
              onDepartmentChange={setDepartmentId}
              onFacultyChange={setFacultyId}
              onSchoolChange={(value) => {
                setSchoolId(value);
                setFacultyId('');
                setDepartmentId('');
              }}
              schoolId={schoolId}
            />

            <AuthSelectField
              icon={(
                <GraduationCap
                  aria-hidden="true"
                  className="size-lg"
                />
              )}
              id="signup-level"
              label="Current level"
              onChange={(event) => setLevel(event.target.value)}
              required
              value={level}
            >
              <option value="">Choose your level</option>
              {LEVELS.map((item) => {
                return (
                  <option
                    key={item}
                    value={item}
                  >
                    {item} level
                  </option>
                );
              })}
            </AuthSelectField>

            <label
              className={authFieldWrapperClass}
              htmlFor="signup-jamb"
            >
              <span className={authFieldLabelClass}>
                JAMB registration number
              </span>
              <input
                autoComplete="off"
                className={authInputClass}
                id="signup-jamb"
                onChange={(event) => setJambRegNo(event.target.value)}
                placeholder="e.g. 2025 1234 567 AB"
                value={jambRegNo}
              />
            </label>

            <label
              className={authFieldWrapperClass}
              htmlFor="signup-matric"
            >
              <span className={authFieldLabelClass}>
                Matric number (optional)
              </span>
              <input
                autoComplete="off"
                className={authInputClass}
                id="signup-matric"
                onChange={(event) => setMatricNo(event.target.value)}
                placeholder="Matric number"
                value={matricNo}
              />
            </label>

            <label
              className="flex items-start gap-sm text-xs leading-relaxed text-auth-muted"
              htmlFor="signup-consent"
            >
              <input
                checked={consent}
                className="mt-2xs size-lg shrink-0 accent-auth-blue"
                id="signup-consent"
                onChange={(event) => setConsent(event.target.checked)}
                required
                type="checkbox"
              />
              <span>
                I agree to the{' '}
                <Link
                  className={authInlineLinkClass}
                  href="/privacy-policy"
                >
                  Privacy Policy
                </Link>
                {' and '}
                <Link
                  className={authInlineLinkClass}
                  href="/terms-of-service"
                >
                  Terms of Service
                </Link>
                .
              </span>
            </label>
          </>
        )}

        {error ? (
          <p
            className={authErrorClass}
            role="alert"
          >
            {error}
          </p>
        ) : null}

        {step === 2 ? (
          <button
            className="text-left text-xs font-semibold text-auth-blue"
            onClick={() => setStep(1)}
            type="button"
          >
            Back to your details
          </button>
        ) : null}

        <AuthSubmitButton disabled={isSubmitting}>
          {step === 1
            ? 'Continue to school details'
            : isSubmitting
              ? 'Creating account...'
              : 'Create student account'}
        </AuthSubmitButton>
      </ValidatedForm>

      <GuestButton schoolId={schoolId} />

      <p className={authNoteClass}>
        Already have an account?{' '}
        <Link
          className={authInlineLinkClass}
          href="/login"
        >
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}

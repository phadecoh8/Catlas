import Link from 'next/link';
import {
  Accessibility,
  Bot,
  Bell,
  BookOpen,
  Building2,
  ChevronRight,
  CircleHelp,
  Download,
  UserRoundPlus,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import {
  LowDataToggle,
} from '@/components/settings/low-data-toggle';
import {
  StudentPageFrame,
} from '@/components/layout/student-page-frame';
import {
  getSession,
} from '@/lib/auth/session';
import {
  SignOutButton,
} from '@/components/auth/sign-out-button';

function PreferenceRow({
  Icon,
  label,
  description,
  checked,
  color,
}: {
  Icon: LucideIcon;
  label: string;
  description: string;
  checked: boolean;
  color: string;
}) {
  return (
    <label className="preference-row">
      <span className={`preference-icon ${color}`}><Icon aria-hidden="true" /></span>
      <span className="preference-copy">
        <strong>{label}</strong>
        <span>{description}</span>
      </span>
      <input defaultChecked={checked} type="checkbox" />
    </label>
  );
}

function SettingsLink({
  Icon,
  title,
  description,
  href,
  color,
}: {
  Icon: LucideIcon;
  title: string;
  description: string;
  href: string;
  color: string;
}) {
  return (
    <Link className="settings-link-row" href={href}>
      <span className={`preference-icon ${color}`}><Icon aria-hidden="true" /></span>
      <span className="preference-copy">
        <strong>{title}</strong>
        <span>{description}</span>
      </span>
      <ChevronRight aria-hidden="true" className="settings-chevron" />
    </Link>
  );
}

export default async function SettingsPage() {
  const session = await getSession();
  const user = session?.user.role === 'student'
    ? session.user
    : null;
  const initials = user?.name.trim().split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('') || 'CA';

  return (
    <StudentPageFrame route="settings">
      <main className="app-screen settings-screen">
        <p className="page-kicker">Make Catlas work for you</p>
        <h1 className="route-heading">Settings</h1>

        <Link className="settings-profile-card" href="/settings/account">
          <span aria-hidden="true" className="settings-profile-avatar">
            {initials}
          </span>
          <span className="settings-profile-copy">
            <strong>{user?.name || 'Your account'}</strong>
            <span>
              {user
                ? `${user.department || user.school} · ${user.level || 'Student'}`
                : 'Manage your Catlas account'}
            </span>
            <small>Verified student</small>
          </span>
          <ChevronRight aria-hidden="true" />
        </Link>

        <section aria-labelledby="preferences-heading" className="settings-section">
          <p className="page-eyebrow">PREFERENCES</p>
          <div className="preference-list">
            <LowDataToggle />
            <PreferenceRow
              checked
              color="blue"
              description="20 minutes before your class"
              Icon={Bell}
              label="Class reminders"
            />
            <PreferenceRow
              checked={false}
              color="ash"
              description="Prefer accessible paths"
              Icon={Accessibility}
              label="Step-free routes"
            />
            <Link
              className="settings-link-row account-preference-row"
              href="/settings/account"
            >
              <span className="preference-icon blue">
                <UserRound aria-hidden="true" />
              </span>
              <span className="preference-copy">
                <strong>Account</strong>
                <span>Manage your account details</span>
              </span>
              <ChevronRight
                aria-hidden="true"
                className="settings-chevron"
              />
            </Link>
          </div>
        </section>

        <section aria-labelledby="campus-support-heading" className="settings-section">
          <p className="page-eyebrow" id="campus-support-heading">SUPPORT</p>
          <div className="settings-link-list">
            <SettingsLink
              color="purple"
              description="Learn how to use Catlas"
              href="/catline"
              Icon={Bot}
              title="Ask Catlas AI"
            />
            <SettingsLink
              color="ash"
              description="Help us improve your campus"
              href="/help"
              Icon={CircleHelp}
              title="Report a problem"
            />
            <SettingsLink
              color="orange"
              description="Share your thoughts with your school"
              href="/settings/feedback"
              Icon={CircleHelp}
              title="Send feedback"
            />
            <SettingsLink
              color="blue"
              description="Your school campus"
              href="/settings/campus"
              Icon={Building2}
              title="My campus"
            />
            <SettingsLink
              color="ash"
              description="Campus places saved on this device"
              href="/bookmarks"
              Icon={Download}
              title="Offline campus map"
            />
            <SettingsLink
              color="orange"
              description="Get help using Catlas"
              href="/help"
              Icon={CircleHelp}
              title="Help"
            />
            <SettingsLink
              color="purple"
              description="Learn about Catlas"
              href="/settings/about"
              Icon={BookOpen}
              title="About Catlas"
            />
            <SettingsLink
              color="blue"
              description="Send feedback to your school"
              href="/settings/feedback"
              Icon={CircleHelp}
              title="Feedback"
            />
            <SettingsLink
              color="purple"
              description="Meet the founder and find their links"
              href="/settings/founder"
              Icon={UserRoundPlus}
              title="Founder"
            />
          </div>
        </section>

        <div className="settings-meta">
          <span>CNS · Campus Navigation System</span>
          <span>v1.0</span>
        </div>
        <div className="settings-legal-links">
          <Link href="/settings/privacy-policy">Privacy policy</Link>
          <Link href="/settings/terms-of-service">Terms of service</Link>
          <SignOutButton />
        </div>
      </main>
    </StudentPageFrame>
  );
}

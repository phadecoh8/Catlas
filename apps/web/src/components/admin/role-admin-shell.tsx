'use client';

import Link from 'next/link';
import {
  usePathname,
} from 'next/navigation';
import {
  useState,
} from 'react';
import {
  CatlasLogo,
} from '@/components/layout/logo';
import {
  signOut,
} from '@/lib/auth/client';
import {
  BookOpen,
  Building2,
  CalendarDays,
  ClipboardList,
  DoorOpen,
  Flag,
  GraduationCap,
  LayoutDashboard,
  Megaphone,
  Menu,
  MessageSquare,
  ShoppingBag,
  Upload,
  UserRoundPlus,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';

export type AdminRoleKey =
  | 'school'
  | 'faculty'
  | 'department'
  | 'governor';

type NavItem = {
  label: string;
  href: string;
  Icon: LucideIcon;
};

type RoleConfig = {
  eyebrow: string;
  homeHref: string;
  navigation: NavItem[];
};

const ROLE_CONFIG: Record<AdminRoleKey, RoleConfig> = {
  school: {
    eyebrow: 'School administration',
    homeHref: '/admin/school',
    navigation: [
      {
        label: 'Dashboard',
        href: '/admin/school',
        Icon: LayoutDashboard,
      },
      {
        label: 'Students',
        href: '/admin/school/students',
        Icon: Users,
      },
      {
        label: 'Announcements',
        href: '/admin/school/announcements',
        Icon: Megaphone,
      },
      {
        label: 'Events',
        href: '/admin/school/events',
        Icon: CalendarDays,
      },
      {
        label: 'Feedback',
        href: '/admin/school/feedback',
        Icon: MessageSquare,
      },
      {
        label: 'Session dates',
        href: '/admin/school/session',
        Icon: CalendarDays,
      },
      {
        label: 'Locations',
        href: '/admin/school/locations',
        Icon: Building2,
      },
      {
        label: 'Essentials',
        href: '/admin/school/essentials',
        Icon: ShoppingBag,
      },
      {
        label: 'Buildings',
        href: '/admin/school/buildings',
        Icon: Building2,
      },
      {
        label: 'Indoor places',
        href: '/admin/school/indoor-places',
        Icon: DoorOpen,
      },
      {
        label: 'Bulk upload',
        href: '/admin/school/bulk-upload',
        Icon: Upload,
      },
      {
        label: 'Enrollment review',
        href: '/admin/school/verification',
        Icon: ClipboardList,
      },
      {
        label: 'Location reports',
        href: '/admin/school/reports',
        Icon: Flag,
      },
      {
        label: 'Graduation review',
        href: '/admin/school/graduation',
        Icon: GraduationCap,
      },
      {
        label: 'Accounts',
        href: '/admin/school/accounts',
        Icon: UserRoundPlus,
      },
    ],
  },
  faculty: {
    eyebrow: 'Faculty administration',
    homeHref: '/admin/faculty',
    navigation: [
      {
        label: 'Dashboard',
        href: '/admin/faculty',
        Icon: LayoutDashboard,
      },
      {
        label: 'Students',
        href: '/admin/faculty/students',
        Icon: Users,
      },
      {
        label: 'Announcements',
        href: '/admin/faculty/announcements',
        Icon: Megaphone,
      },
      {
        label: 'Events',
        href: '/admin/faculty/events',
        Icon: CalendarDays,
      },
      {
        label: 'Feedback',
        href: '/admin/faculty/feedback',
        Icon: MessageSquare,
      },
      {
        label: 'Accounts',
        href: '/admin/faculty/accounts',
        Icon: UserRoundPlus,
      },
    ],
  },
  department: {
    eyebrow: 'Department administration',
    homeHref: '/admin/department',
    navigation: [
      {
        label: 'Dashboard',
        href: '/admin/department',
        Icon: LayoutDashboard,
      },
      {
        label: 'Students',
        href: '/admin/department/students',
        Icon: Users,
      },
      {
        label: 'Announcements',
        href: '/admin/department/announcements',
        Icon: Megaphone,
      },
      {
        label: 'Events',
        href: '/admin/department/events',
        Icon: CalendarDays,
      },
      {
        label: 'Feedback',
        href: '/admin/department/feedback',
        Icon: MessageSquare,
      },
      {
        label: 'Accounts',
        href: '/admin/department/accounts',
        Icon: UserRoundPlus,
      },
    ],
  },
  governor: {
    eyebrow: 'Class governor dashboard',
    homeHref: '/admin/governor',
    navigation: [
      {
        label: 'Dashboard',
        href: '/admin/governor',
        Icon: LayoutDashboard,
      },
      {
        label: 'Students',
        href: '/admin/governor/students',
        Icon: Users,
      },
      {
        label: 'Class updates',
        href: '/admin/governor/classes',
        Icon: BookOpen,
      },
      {
        label: 'Weekly timetable',
        href: '/admin/governor/schedule',
        Icon: CalendarDays,
      },
      {
        label: 'Assignments',
        href: '/admin/governor/assignments',
        Icon: ClipboardList,
      },
    ],
  },
};

type RoleAdminShellProps = {
  children: React.ReactNode;
  role: AdminRoleKey;
};

export function RoleAdminShell({
  children,
  role,
}: RoleAdminShellProps) {
  const pathname = usePathname();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const config = ROLE_CONFIG[role];

  return (
    <div
      className={
        'role-admin-shell min-h-screen bg-[var(--color-bg)] '
        + 'text-[var(--color-text)] md:flex'
      }
    >
      <header className="flex items-center gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 md:hidden">
        <button
          aria-controls="role-admin-sidebar"
          aria-expanded={isSidebarOpen}
          aria-label={
            isSidebarOpen ? 'Close navigation menu' : 'Open navigation menu'
          }
          className="flex h-10 w-10 items-center justify-center rounded-md hover:bg-[var(--color-bg)]"
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          type="button"
        >
          {isSidebarOpen ? (
            <X aria-hidden="true" className="h-5 w-5" />
          ) : (
            <Menu aria-hidden="true" className="h-5 w-5" />
          )}
        </button>
        <span className="font-[var(--font-heading)] font-bold">
          Catlas administration
        </span>
      </header>

      {isSidebarOpen && (
        <button
          aria-label="Close navigation menu"
          className="admin-mobile-backdrop fixed inset-0 z-30 bg-black/50 md:hidden"
          onClick={() => setIsSidebarOpen(false)}
          type="button"
        />
      )}

      <aside
        className={`admin-mobile-sidebar fixed inset-y-0 left-0 z-40 w-72 border-r border-[var(--color-border)] bg-[var(--color-surface)] p-4 transition-transform duration-200 md:static md:min-h-screen md:w-64 md:shrink-0 md:translate-x-0 md:p-5 ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        id="role-admin-sidebar"
      >
        <Link
          aria-label="Catlas admin home"
          className="flex items-center gap-3 px-2 py-2"
          href={config.homeHref}
        >
          <CatlasLogo className="h-10 w-10" />
          <span className="font-[var(--font-heading)] text-xl font-bold">
            Catlas
          </span>
        </Link>
        <div
          aria-hidden="true"
          className="my-5 border-t border-[var(--color-border)]"
        />
        <nav aria-label={`${config.eyebrow} navigation`}>
          <ul className="grid grid-cols-1 gap-2">
            {config.navigation.map(({
              label, href, Icon,
            }) => {
              const isActive = href === config.homeHref
                ? pathname === href
                : pathname === href || pathname.startsWith(`${href}/`);

              return (
                <li key={label}>
                  <SidebarLink
                    active={isActive}
                    href={href}
                    Icon={Icon}
                    label={label}
                    onClick={() => setIsSidebarOpen(false)}
                  />
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>

      <div className="role-admin-content min-w-0 flex-1 px-5 py-8 sm:px-8">
        {children}
      </div>
    </div>
  );
}

type RoleAdminPageLayoutProps = {
  children: React.ReactNode;
  previewMode?: boolean;
  role: AdminRoleKey;
  subtitle: string;
  title: string;
};

export function RoleAdminPageLayout({
  children,
  previewMode = false,
  role,
  subtitle,
  title,
}: RoleAdminPageLayoutProps) {
  const config = ROLE_CONFIG[role];

  async function handleSignOut() {
    await signOut({
      redirectTo: '/meh/login',
    });
  }

  return (
    <RoleAdminShell role={role}>
      <div className="role-admin-page-content mx-auto max-w-6xl">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-border)] pb-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-300">
              {config.eyebrow}
            </p>
            <h1 className="mt-2 font-[var(--font-heading)] text-3xl font-bold">
              {title}
            </h1>
            <p className="mt-2 text-sm text-[var(--color-muted)]">
              {subtitle}
            </p>
          </div>
          {previewMode ? (
            <span className="rounded-full border border-[var(--color-border)] px-3 py-1 text-xs font-semibold text-[var(--color-muted)]">
              Preview data
            </span>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <Link
                className="inline-flex min-h-10 items-center rounded-md border border-[var(--color-border)] px-4 py-2 text-sm font-semibold hover:bg-[var(--color-surface)]"
                href="/admin/account/password"
              >
                Change password
              </Link>
              <button
                className="min-h-10 rounded-md border border-[var(--color-border)] px-4 py-2 text-sm font-semibold hover:bg-[var(--color-surface)]"
                onClick={handleSignOut}
                type="button"
              >
                Sign out
              </button>
            </div>
          )}
        </header>
        {children}
      </div>
    </RoleAdminShell>
  );
}

function SidebarLink({
  active,
  href,
  Icon,
  label,
  onClick,
}: {
  active: boolean;
  href: string;
  Icon: LucideIcon;
  label: string;
  onClick: () => void;
}) {
  return (
    <Link
      aria-current={active ? 'page' : undefined}
      className={`flex min-h-11 items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
        active
          ? 'bg-[var(--color-primary)] text-white'
          : 'text-[var(--color-muted)] hover:bg-[var(--color-bg)] hover:text-[var(--color-text)]'
      }`}
      href={href}
      onClick={onClick}
    >
      <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
      <span>{label}</span>
    </Link>
  );
}

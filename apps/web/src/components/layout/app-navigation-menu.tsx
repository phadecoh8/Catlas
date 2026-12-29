'use client';

import Link from 'next/link';
import {
  useEffect,
  useState,
} from 'react';
import {
  createPortal,
} from 'react-dom';
import {
  BookOpen,
  House,
  Map,
  Menu,
  PawPrint,
  Search,
  Settings,
  X,
} from 'lucide-react';
import {
  CatlasLogo,
} from '@/components/layout/logo';
import {
  usePathname,
} from 'next/navigation';

const links = [
  {
    href: '/home',
    label: 'Home',
    Icon: House,
  },
  {
    href: '/search',
    label: 'Search',
    Icon: Search,
  },
  {
    href: '/classroom',
    label: 'Classroom',
    Icon: BookOpen,
  },
  {
    href: '/map',
    label: 'Map',
    Icon: Map,
  },
  {
    href: '/settings',
    label: 'Settings',
    Icon: Settings,
  },
];

export function AppNavigationMenu() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    }

    window.addEventListener('keydown', closeOnEscape);

    return () => {
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  function isActive(href: string): boolean {
    if (href === '/home') {
      return pathname === '/home';
    }

    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <>
      <button
        aria-controls="app-navigation-drawer"
        aria-expanded={open}
        aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
        className="app-menu-trigger"
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
      </button>
      {open && typeof document !== 'undefined'
        ? createPortal(
          <>
            <button
              aria-label="Close navigation menu"
              className="app-navigation-backdrop"
              onClick={() => setOpen(false)}
              type="button"
            />
            <aside
              aria-label="Main navigation"
              aria-modal="true"
              className="app-navigation-drawer"
              id="app-navigation-drawer"
              role="dialog"
            >
              <div className="app-navigation-heading">
                <Link
                  aria-label="Catlas home"
                  className="app-navigation-brand"
                  href="/home"
                  onClick={() => setOpen(false)}
                >
                  <CatlasLogo className="app-navigation-logo" />
                  <span>
                    <strong>Catlas</strong>
                    <small>Campus, mapped.</small>
                  </span>
                </Link>
                <button
                  aria-label="Close navigation menu"
                  className="app-navigation-close"
                  onClick={() => setOpen(false)}
                  type="button"
                >
                  <X aria-hidden="true" />
                </button>
              </div>
              <nav className="app-navigation-links">
                {links.map(({
                  href, label, Icon,
                }) => (
                  <Link
                    aria-current={isActive(href) ? 'page' : undefined}
                    className={isActive(href) ? 'active' : ''}
                    href={href}
                    key={href}
                    onClick={() => setOpen(false)}
                  >
                    <Icon aria-hidden="true" />
                    <span>{label}</span>
                  </Link>
                ))}
              </nav>
              <div className="app-navigation-footer">
                <Link
                  aria-current={isActive('/catline') ? 'page' : undefined}
                  className={isActive('/catline')
                    ? 'app-navigation-assistant active'
                    : 'app-navigation-assistant'}
                  href="/catline"
                  onClick={() => setOpen(false)}
                >
                  <PawPrint aria-hidden="true" />
                  <span>Meet your Catlas assistant</span>
                </Link>
                <Link
                  className="app-navigation-feedback"
                  href="/settings/feedback"
                  onClick={() => setOpen(false)}
                >
                  Share feedback
                </Link>
              </div>
            </aside>
          </>,
          document.body,
        )
        : null}
    </>
  );
}

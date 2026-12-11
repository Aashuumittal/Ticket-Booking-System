import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { Button } from '../Button';
import { Wordmark } from './Logo';

interface NavItem {
  to: string;
  label: string;
  icon: string;
  adminOnly?: boolean;
}

/** One list drives both the desktop header and the mobile tab bar. */
const NAV: NavItem[] = [
  { to: '/', label: 'Events', icon: 'M4 7h16M4 12h16M4 17h10' },
  { to: '/bookings', label: 'My bookings', icon: 'M5 5h14v14l-7-3-7 3V5Z' },
  { to: '/admin', label: 'Manage', icon: 'M4 6h16M4 12h16M4 18h16', adminOnly: true },
];

function NavIcon({ path }: { path: string }) {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" aria-hidden="true">
      <path d={path} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export function AppShell() {
  const { isAdmin, signOut, role } = useAuth();
  const items = NAV.filter((item) => !item.adminOnly || isAdmin);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-line bg-surface/85 sticky top-0 z-40 border-b backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-6 px-4 sm:px-6">
          <Wordmark />

          {/* Inline navigation on wider screens; the tab bar covers small ones. */}
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                    isActive ? 'bg-raised text-ink' : 'text-ink-soft hover:text-ink hover:bg-raised'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-3">
            {role === 'admin' && (
              <span className="bg-ink hidden rounded-full px-2.5 py-1 text-xs font-bold text-white sm:inline">
                Admin
              </span>
            )}
            <Button variant="outline" size="sm" onClick={signOut}>
              Sign out
            </Button>
          </div>
        </div>
      </header>

      {/* Bottom padding keeps content clear of the mobile tab bar. */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-28 sm:px-6 md:pb-12">
        <Outlet />
      </main>

      <nav
        className="border-line bg-surface/95 fixed inset-x-0 bottom-0 z-40 border-t backdrop-blur md:hidden"
        aria-label="Main"
      >
        <div className="mx-auto flex max-w-md">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex flex-1 flex-col items-center gap-1 py-3 text-[0.6875rem] font-semibold
                 transition-colors ${isActive ? 'text-accent' : 'text-ink-faint'}`
              }
            >
              <NavIcon path={item.icon} />
              {item.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}

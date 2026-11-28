import { NavLink, Link } from 'react-router-dom';
import {
  BarChart3,
  CalendarCheck2,
  ChevronsLeft,
  ChevronsRight,
  LayoutDashboard,
  LogOut,
  Moon,
  Plus,
  Settings,
  Sun,
  Target,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { cn } from '../../utils/cn.js';
import { Logo } from './Logo.jsx';
import { Tooltip } from '../ui/tooltip.jsx';
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownSeparator,
  DropdownTrigger,
} from '../ui/dropdown.jsx';

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/today', label: 'Today', icon: CalendarCheck2 },
  { to: '/goals', label: 'Goals', icon: Target },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function Sidebar({ collapsed, onToggle, onNavigate, mobile = false }) {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const initials = (user?.name ?? '?')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <aside
      className={cn(
        'flex h-full flex-col border-r border-border bg-sidebar transition-[width] duration-200',
        collapsed ? 'w-[60px]' : 'w-60',
      )}
      aria-label="Primary"
    >
      <div
        className={cn(
          'flex h-14 items-center',
          collapsed ? 'justify-center' : 'justify-between px-4',
        )}
      >
        <Link to="/dashboard" onClick={onNavigate} aria-label="GoalForge dashboard">
          <Logo collapsed={collapsed} />
        </Link>
        {!collapsed && !mobile && (
          <button
            onClick={onToggle}
            className="rounded-md p-1 text-subtle hover:bg-surface-2 hover:text-fg"
            aria-label="Collapse sidebar"
          >
            <ChevronsLeft className="size-4" />
          </button>
        )}
      </div>

      <div className={cn('pb-2', collapsed ? 'px-2' : 'px-3')}>
        <Tooltip content={collapsed ? 'New goal' : null} side="right">
          <Link
            to="/goals/new"
            onClick={onNavigate}
            className={cn(
              'flex h-8 items-center justify-center gap-1.5 rounded-lg bg-primary text-[13px] font-medium text-primary-fg transition-colors hover:bg-primary-hover',
              collapsed ? 'w-full' : 'w-full',
            )}
          >
            <Plus className="size-4" />
            {!collapsed && 'New goal'}
          </Link>
        </Tooltip>
      </div>

      <nav className={cn('flex-1 space-y-0.5 py-2', collapsed ? 'px-2' : 'px-3')}>
        {NAV.map(({ to, label, icon: Icon }) => (
          <Tooltip key={to} content={collapsed ? label : null} side="right">
            <NavLink
              to={to}
              end={to === '/goals' ? false : undefined}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  'flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium transition-colors',
                  collapsed && 'justify-center px-0',
                  isActive
                    ? 'bg-surface-2 text-fg'
                    : 'text-muted hover:bg-surface-2/60 hover:text-fg',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={cn('size-4', isActive ? 'text-primary' : 'text-subtle')}
                    aria-hidden
                  />
                  {!collapsed && label}
                </>
              )}
            </NavLink>
          </Tooltip>
        ))}
      </nav>

      {collapsed && !mobile && (
        <button
          onClick={onToggle}
          className="mx-auto mb-2 rounded-md p-1.5 text-subtle hover:bg-surface-2 hover:text-fg"
          aria-label="Expand sidebar"
        >
          <ChevronsRight className="size-4" />
        </button>
      )}

      <div className={cn('border-t border-border p-2')}>
        <Dropdown>
          <DropdownTrigger asChild>
            <button
              className={cn(
                'flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left transition-colors hover:bg-surface-2',
                collapsed && 'justify-center',
              )}
              aria-label="Account menu"
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[11px] font-semibold text-primary">
                {initials}
              </span>
              {!collapsed && (
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-medium text-fg">
                    {user?.name}
                  </span>
                  <span className="block truncate text-[11px] text-subtle">{user?.email}</span>
                </span>
              )}
            </button>
          </DropdownTrigger>
          <DropdownContent align="start" side="top" className="w-52">
            <DropdownItem icon={theme === 'dark' ? Sun : Moon} onSelect={toggle}>
              {theme === 'dark' ? 'Light theme' : 'Dark theme'}
            </DropdownItem>
            <DropdownItem icon={Settings} asChild>
              <Link to="/settings" onClick={onNavigate}>
                Settings
              </Link>
            </DropdownItem>
            <DropdownSeparator />
            <DropdownItem icon={LogOut} onSelect={logout}>
              Log out
            </DropdownItem>
          </DropdownContent>
        </Dropdown>
      </div>
    </aside>
  );
}

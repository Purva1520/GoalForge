import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { ChevronRight, FlaskConical, Menu, Sparkles } from 'lucide-react';
import { Dialog as D } from 'radix-ui';
import { Sidebar } from './Sidebar.jsx';
import { LayoutProvider, useLayout } from '../../context/LayoutContext.jsx';
import { useAiStatus } from '../../hooks/useAiStatus.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { Badge } from '../ui/badge.jsx';
import { Tooltip } from '../ui/tooltip.jsx';

const LABELS = {
  dashboard: 'Dashboard',
  today: 'Today',
  goals: 'Goals',
  new: 'New goal',
  analytics: 'Analytics',
  settings: 'Settings',
};

function Breadcrumbs() {
  const { pathname } = useLocation();
  const { crumb } = useLayout();
  const parts = pathname.split('/').filter(Boolean);
  const items = parts.map((p, i) => ({
    href: `/${parts.slice(0, i + 1).join('/')}`,
    label: LABELS[p] ?? (i === parts.length - 1 ? (crumb ?? '…') : p),
  }));
  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1 text-[13px]">
      {items.map((it, i) => (
        <span key={it.href} className="flex min-w-0 items-center gap-1">
          {i > 0 && <ChevronRight className="size-3.5 shrink-0 text-subtle" aria-hidden />}
          {i === items.length - 1 ? (
            <span className="truncate font-medium text-fg" aria-current="page">
              {it.label}
            </span>
          ) : (
            <Link to={it.href} className="truncate text-muted hover:text-fg">
              {it.label}
            </Link>
          )}
        </span>
      ))}
    </nav>
  );
}

function AiModeChip() {
  const ai = useAiStatus();
  if (!ai) return null;
  return ai.mode === 'mock' ? (
    <Tooltip content="No Gemini key configured on the server. AI features return clearly labelled sample output.">
      <Badge tone="warning">
        <FlaskConical /> Mock AI mode
      </Badge>
    </Tooltip>
  ) : (
    <Badge tone="primary">
      <Sparkles /> Gemini
    </Badge>
  );
}

function Shell() {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('gf-sidebar') === 'collapsed';
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();
  const { user } = useAuth();
  const { theme, setTheme } = useTheme();

  // Apply the stored account preference once per login.
  useEffect(() => {
    if (user?.preferences?.theme && user.preferences.theme !== theme)
      setTheme(user.preferences.theme);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => {
    try {
      localStorage.setItem('gf-sidebar', collapsed ? 'collapsed' : 'expanded');
    } catch {
      /* ignore */
    }
  }, [collapsed]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="flex min-h-dvh">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-1.5 focus:text-white"
      >
        Skip to content
      </a>
      <div className="sticky top-0 hidden h-dvh shrink-0 md:block">
        <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />
      </div>

      <D.Root open={mobileOpen} onOpenChange={setMobileOpen}>
        <D.Portal>
          <D.Overlay className="animate-overlay-in fixed inset-0 z-40 bg-black/60 md:hidden" />
          <D.Content className="fixed inset-y-0 left-0 z-50 md:hidden" aria-describedby={undefined}>
            <D.Title className="sr-only">Navigation</D.Title>
            <Sidebar collapsed={false} mobile onNavigate={() => setMobileOpen(false)} />
          </D.Content>
        </D.Portal>
      </D.Root>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-bg/85 px-4 backdrop-blur md:px-6">
          <button
            className="-ml-1 rounded-md p-1.5 text-muted hover:bg-surface-2 hover:text-fg md:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
          >
            <Menu className="size-5" />
          </button>
          <div className="min-w-0 flex-1">
            <Breadcrumbs />
          </div>
          <AiModeChip />
        </header>
        <main id="main" className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 md:px-8 md:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export function AppLayout() {
  return (
    <LayoutProvider>
      <Shell />
    </LayoutProvider>
  );
}

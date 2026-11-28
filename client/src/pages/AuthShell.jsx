import { Link } from 'react-router-dom';
import { Logo } from '../components/layout/Logo.jsx';

export function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center px-4 py-12">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-72 opacity-60"
        style={{
          background: 'radial-gradient(600px 220px at 50% 0%, var(--primary-soft), transparent)',
        }}
        aria-hidden
      />
      <Link to="/" className="relative mb-8" aria-label="GoalForge home">
        <Logo />
      </Link>
      <div className="animate-fade-in relative w-full max-w-sm rounded-xl border border-border bg-surface p-6 shadow-card">
        <h1 className="text-lg font-medium tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-[13px] text-muted">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
      {footer && <p className="relative mt-6 text-[13px] text-muted">{footer}</p>}
    </div>
  );
}

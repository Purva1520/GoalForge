import { cn } from '../../utils/cn.js';

export function LogoMark({ className }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('size-6', className)} aria-hidden>
      <rect width="32" height="32" rx="8" fill="var(--primary)" />
      <path
        d="M9 21.5 14 16l3.5 3.5L23 12"
        fill="none"
        stroke="#fff"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="23" cy="12" r="2" fill="#fff" />
    </svg>
  );
}

export function Logo({ className, collapsed = false }) {
  return (
    <span className={cn('flex items-center gap-2', className)}>
      <LogoMark />
      {!collapsed && (
        <span className="text-[15px] font-semibold tracking-tight text-fg">GoalForge</span>
      )}
    </span>
  );
}

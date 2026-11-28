import { Check, Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn.js';

export function Spinner({ className }) {
  return (
    <Loader2 className={cn('size-4 animate-spin text-subtle', className)} aria-label="Loading" />
  );
}

export function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <div
      className={cn('flex flex-col items-center justify-center px-6 py-10 text-center', className)}
    >
      {Icon && (
        <div className="mb-3 flex size-10 items-center justify-center rounded-xl border border-border bg-surface-2">
          <Icon className="size-5 text-subtle" aria-hidden />
        </div>
      )}
      <p className="text-sm font-medium text-fg">{title}</p>
      {description && <p className="mt-1 max-w-sm text-[13px] text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div
      className="rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-[13px] text-danger"
      role="alert"
    >
      <span>{error?.message ?? 'Something went wrong.'}</span>
      {onRetry && (
        <button onClick={() => onRetry()} className="ml-2 font-medium underline underline-offset-2">
          Retry
        </button>
      )}
    </div>
  );
}

/** Round completion checkbox used for tasks. */
export function TaskCheck({ checked, onChange, disabled, label, size = 'md' }) {
  const dims = size === 'sm' ? 'size-4' : 'size-[18px]';
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onChange(!checked);
      }}
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full border transition-all duration-150 disabled:opacity-50',
        dims,
        checked
          ? 'border-success bg-success text-white'
          : 'border-border-strong text-transparent hover:border-primary hover:text-primary/60',
      )}
    >
      <Check className="size-3" strokeWidth={3} />
    </button>
  );
}

export function Segmented({ value, onChange, options, className, size = 'md' }) {
  return (
    <div
      className={cn('inline-flex rounded-lg border border-border bg-surface-2 p-0.5', className)}
      role="tablist"
    >
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'rounded-md px-2.5 font-medium transition-colors',
            size === 'sm' ? 'h-6 text-xs' : 'h-7 text-[13px]',
            value === o.value ? 'bg-surface text-fg shadow-sm' : 'text-muted hover:text-fg',
          )}
        >
          {o.label}
          {o.count != null && <span className="ml-1.5 text-subtle tabular">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Kbd({ children }) {
  return (
    <kbd className="rounded border border-border bg-surface-2 px-1 font-sans text-[10px] text-subtle">
      {children}
    </kbd>
  );
}

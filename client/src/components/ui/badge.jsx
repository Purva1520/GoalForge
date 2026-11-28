import { cn } from '../../utils/cn.js';

const tones = {
  default: 'bg-surface-2 text-muted border-border',
  primary: 'bg-primary-soft text-primary border-transparent',
  success: 'bg-success-soft text-success border-transparent',
  warning: 'bg-warning-soft text-warning border-transparent',
  danger: 'bg-danger-soft text-danger border-transparent',
  muted: 'bg-transparent text-subtle border-border',
  outline: 'bg-transparent text-muted border-border',
};

export function Badge({ tone = 'default', className, children, ...props }) {
  return (
    <span
      className={cn(
        'inline-flex h-5 items-center gap-1 rounded-md border px-1.5 text-[11px] font-medium whitespace-nowrap [&_svg]:size-3',
        tones[tone] ?? tones.default,
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}

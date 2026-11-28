import { cn } from '../../utils/cn.js';

export function Card({ className, as: Comp = 'div', ...props }) {
  return (
    <Comp className={cn('rounded-xl border border-border bg-surface', className)} {...props} />
  );
}

export function CardHeader({ title, description, action, className, icon: Icon }) {
  return (
    <div className={cn('flex items-start justify-between gap-3 px-4 pt-4 pb-3', className)}>
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 text-sm font-medium text-fg">
          {Icon && <Icon className="size-4 text-subtle" aria-hidden />}
          {title}
        </h2>
        {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function CardBody({ className, ...props }) {
  return <div className={cn('px-4 pb-4', className)} {...props} />;
}

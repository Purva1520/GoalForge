import { Card } from '../ui/card.jsx';
import { cn } from '../../utils/cn.js';

export function MetricCard({ label, value, hint, icon: Icon, className, accent }) {
  return (
    <Card className={cn('p-4', className)}>
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-muted">{label}</p>
        {Icon && <Icon className={cn('size-4', accent ?? 'text-subtle')} aria-hidden />}
      </div>
      <p className="mt-2 text-2xl font-medium tracking-tight text-fg tabular">{value}</p>
      {hint && <p className="mt-0.5 truncate text-xs text-subtle">{hint}</p>}
    </Card>
  );
}

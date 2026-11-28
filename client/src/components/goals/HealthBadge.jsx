import { Badge } from '../ui/badge.jsx';
import { Tooltip } from '../ui/tooltip.jsx';
import { HEALTH_META } from './healthMeta.js';

export function HealthBadge({ health, showTooltip = true, className }) {
  const status = typeof health === 'string' ? health : health?.status;
  const meta = HEALTH_META[status];
  if (!meta) return null;
  const Icon = meta.icon;
  const badge = (
    <Badge tone={meta.tone} className={className}>
      <Icon aria-hidden /> {meta.label}
    </Badge>
  );
  if (!showTooltip || typeof health === 'string' || !health?.reasons?.length) return badge;
  return (
    <Tooltip content={health.reasons.join(' ')}>
      <span tabIndex={0} className="inline-flex rounded-md">
        {badge}
      </span>
    </Tooltip>
  );
}

import { Link } from 'react-router-dom';
import { CheckCircle2, Lightbulb, PlayCircle } from 'lucide-react';
import { Button } from '../ui/button.jsx';
import { Badge } from '../ui/badge.jsx';
import { formatMinutes } from '../../utils/format.js';

export function RecommendedCard({ task, onUpdate, compact }) {
  if (!task) return null;
  return (
    <div className="rounded-xl border border-primary/35 bg-primary-soft/50 p-4">
      <p className="flex items-center gap-1.5 text-xs font-medium text-primary">
        <Lightbulb className="size-3.5" /> Recommended next action
      </p>
      <p className="mt-2 text-[15px] font-medium text-fg">{task.title}</p>
      <p className="mt-0.5 text-xs text-muted">
        <Link to={`/goals/${task.goalId}`} className="hover:text-fg">
          {task.goalTitle}
        </Link>{' '}
        · {task.milestoneTitle} · {formatMinutes(task.estimatedMinutes)}
      </p>
      {task.reasons?.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Why this task">
          {task.reasons.map((r) => (
            <Badge key={r} tone={r.startsWith('Overdue') ? 'danger' : 'outline'}>
              {r}
            </Badge>
          ))}
        </div>
      )}
      {!compact && task.completionCriteria && (
        <p className="mt-3 text-[13px] text-muted">Done when: {task.completionCriteria}</p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" variant="primary" onClick={() => onUpdate(task, { status: 'completed' })}>
          <CheckCircle2 /> Mark complete
        </Button>
        {task.status !== 'in_progress' && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onUpdate(task, { status: 'in_progress' })}
          >
            <PlayCircle /> Start
          </Button>
        )}
      </div>
    </div>
  );
}

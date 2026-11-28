import { Link } from 'react-router-dom';
import { Calendar, Clock } from 'lucide-react';
import { Card } from '../ui/card.jsx';
import { Progress } from '../ui/progress.jsx';
import { HealthBadge } from './HealthBadge.jsx';
import { categoryMeta } from '../../utils/constants.js';
import { daysLeftLabel, formatMinutes } from '../../utils/format.js';
import { cn } from '../../utils/cn.js';

export function GoalCard({ goal, today, compact = false, as, to }) {
  const cat = categoryMeta(goal.category);
  const CatIcon = cat.icon;
  const current = goal.milestones?.find((m) => m.id === goal.currentMilestoneId);
  const tone =
    goal.health?.status === 'behind'
      ? 'danger'
      : goal.health?.status === 'at_risk'
        ? 'warning'
        : goal.status === 'completed'
          ? 'success'
          : 'primary';
  const Wrapper = as ?? Link;
  const linkProps = as ? {} : { to: to ?? `/goals/${goal.id}` };

  return (
    <Wrapper
      {...linkProps}
      className="group block rounded-xl focus-visible:outline-2 focus-visible:outline-ring"
    >
      <Card
        className={cn(
          'h-full p-4 transition-colors group-hover:border-border-strong',
          compact && 'p-3.5',
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2">
              <CatIcon className="size-4 text-muted" aria-hidden />
            </span>
            <div className="min-w-0">
              <h3 className="line-clamp-2 text-sm font-medium text-fg">{goal.title}</h3>
              <p className="truncate text-xs text-subtle">
                {goal.status === 'archived' ? 'Archived' : current ? current.title : cat.label}
              </p>
            </div>
          </div>
          {goal.status !== 'archived' && <HealthBadge health={goal.health} />}
        </div>

        <div className="mt-4 flex items-center justify-between text-xs">
          <span className="text-muted tabular">
            {goal.progress.completed}/{goal.progress.total} tasks
          </span>
          <span className="font-medium text-fg tabular">{goal.progress.percent}%</span>
        </div>
        <Progress
          value={goal.progress.percent}
          tone={tone}
          className="mt-1.5"
          label={`${goal.title} progress`}
        />

        {!compact && (
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-subtle">
            <span className="inline-flex items-center gap-1">
              <Calendar className="size-3.5" aria-hidden />
              {goal.status === 'completed' ? 'Completed' : daysLeftLabel(goal.targetDate, today)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5" aria-hidden />
              {goal.dailyAvailableMinutes} min/day
            </span>
            {goal.progress.remainingMinutes > 0 && (
              <span>{formatMinutes(goal.progress.remainingMinutes)} left</span>
            )}
          </div>
        )}
      </Card>
    </Wrapper>
  );
}

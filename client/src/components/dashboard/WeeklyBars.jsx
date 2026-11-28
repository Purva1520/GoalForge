import { formatDate } from '../../utils/format.js';
import { cn } from '../../utils/cn.js';

/** Lightweight CSS bar chart for the last 7 days (keeps the dashboard bundle small). */
export function WeeklyBars({ days, today }) {
  const max = Math.max(1, ...days.map((d) => d.count));
  const total = days.reduce((s, d) => s + d.count, 0);
  return (
    <div>
      <div
        className="flex h-36 items-end gap-2"
        role="img"
        aria-label={`${total} tasks completed in the last 7 days`}
      >
        {days.map((d) => (
          <div
            key={d.date}
            className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
          >
            <span className="text-[11px] text-subtle tabular">{d.count || ''}</span>
            <div
              className={cn(
                'w-full max-w-10 rounded-md transition-[height] duration-500',
                d.count ? 'bg-primary' : 'bg-surface-3',
                d.date === today && d.count && 'bg-primary-hover',
              )}
              style={{ height: d.count ? `${Math.max(8, (d.count / max) * 100)}%` : '4px' }}
              title={`${formatDate(d.date)}: ${d.count} completed`}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        {days.map((d) => (
          <span
            key={d.date}
            className={cn(
              'flex-1 text-center text-[11px]',
              d.date === today ? 'font-medium text-fg' : 'text-subtle',
            )}
          >
            {d.date === today ? 'Today' : formatDate(d.date, { weekday: 'short' })}
          </span>
        ))}
      </div>
      {total === 0 && (
        <p className="mt-3 text-center text-xs text-subtle">No tasks completed this week yet.</p>
      )}
    </div>
  );
}

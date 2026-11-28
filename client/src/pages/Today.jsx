import { useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CalendarCheck2, CheckCircle2, Clock, Plus, Sun } from 'lucide-react';
import { api } from '../services/api.js';
import { useApi } from '../hooks/useApi.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { buttonVariants } from '../components/ui/button-variants.js';
import { Card, CardHeader } from '../components/ui/card.jsx';
import { Progress } from '../components/ui/progress.jsx';
import { EmptyState, ErrorState } from '../components/ui/misc.jsx';
import { Skeleton, SkeletonRows } from '../components/ui/skeleton.jsx';
import { TaskRow } from '../components/tasks/TaskRow.jsx';
import { useTaskActions } from '../components/tasks/useTaskActions.jsx';
import { RecommendedCard } from '../components/tasks/RecommendedCard.jsx';
import { formatDateLong, formatMinutes, pluralize } from '../utils/format.js';

function Section({ title, icon, count, children, action, description }) {
  return (
    <Card>
      <CardHeader
        title={
          <>
            {title}
            {count != null && <span className="ml-1 text-subtle tabular">{count}</span>}
          </>
        }
        icon={icon}
        description={description}
        action={action}
      />
      <div className="divide-y divide-border border-t border-border">{children}</div>
    </Card>
  );
}

export default function Today() {
  useDocumentTitle('Today');
  const { data, error, loading, reload, setData } = useApi(() => api.tasks.today(), []);
  const refresh = useCallback(() => reload({ silent: true }), [reload]);
  const patchLocal = useCallback(
    (id, patch) =>
      setData((d) => {
        if (!d) return d;
        const map = (list) => list.map((t) => (t.id === id ? { ...t, ...patch } : t));
        return {
          ...d,
          focus: map(d.focus),
          today: map(d.today),
          overdue: map(d.overdue),
          recommended: d.recommended?.id === id ? { ...d.recommended, ...patch } : d.recommended,
        };
      }),
    [setData],
  );
  const actions = useTaskActions({ refresh, patchLocal });

  const sections = useMemo(() => {
    if (!data) return null;
    const seen = new Set();
    const todays = [];
    for (const t of [...data.focus.filter((t) => t.scheduledDate >= data.date), ...data.today]) {
      if (seen.has(t.id)) continue;
      seen.add(t.id);
      todays.push(t);
    }
    return { todays, overdue: data.overdue };
  }, [data]);

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-32" />
        <SkeletonRows rows={5} />
      </div>
    );
  }
  if (error && !data) return <ErrorState error={error} onRetry={reload} />;

  const { capacity } = data;
  const plannedToday = sections.todays.reduce((s, t) => s + t.estimatedMinutes, 0);
  const overdueMinutes = data.overdue.reduce((s, t) => s + t.estimatedMinutes, 0);
  const usedPct = capacity.totalMinutes
    ? Math.round((capacity.completedMinutes / capacity.totalMinutes) * 100)
    : 0;
  const overdueGoals = [...new Map(data.overdue.map((t) => [t.goalId, t.goalTitle])).entries()];
  const hasAnything = data.goals.length > 0;
  const row = (t) => (
    <TaskRow
      key={t.id}
      task={t}
      today={data.date}
      showGoal
      highlight={t.id === data.recommended?.id}
      onUpdate={actions.update}
      onEdit={actions.openEdit}
      onDelete={actions.requestDelete}
      onBreakdown={actions.openBreakdown}
    />
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-medium tracking-tight">Today</h1>
          <p className="mt-1 text-[13px] text-muted">{formatDateLong(data.date)}</p>
        </div>
      </header>

      {!hasAnything ? (
        <EmptyState
          icon={Sun}
          className="rounded-xl border border-dashed border-border"
          title="Nothing planned yet"
          description="Create a goal and GoalForge will schedule tasks across your days — they’ll show up here."
          action={
            <Link to="/goals/new" className={buttonVariants({ variant: 'primary' })}>
              <Plus /> Create a goal
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
          <div className="space-y-4">
            {data.recommended ? (
              <RecommendedCard task={data.recommended} onUpdate={actions.update} />
            ) : (
              <div className="flex items-center gap-3 rounded-xl border border-success/25 bg-success-soft p-4 text-[13px]">
                <CheckCircle2 className="size-5 text-success" />
                <p>
                  You’re all caught up. Nothing is due — enjoy the slack or work ahead from a goal’s
                  roadmap.
                </p>
              </div>
            )}

            <Section
              title="Today’s tasks"
              icon={CalendarCheck2}
              count={sections.todays.length}
              description={
                sections.todays.length ? `${formatMinutes(plannedToday)} planned` : undefined
              }
            >
              {sections.todays.length ? (
                sections.todays.map(row)
              ) : (
                <p className="px-4 py-4 text-[13px] text-muted">Nothing scheduled for today.</p>
              )}
            </Section>

            {data.overdue.length > 0 && (
              <Section
                title="Overdue"
                icon={AlertTriangle}
                count={data.overdue.length}
                description={`${formatMinutes(overdueMinutes)} behind`}
              >
                {data.overdue.map(row)}
                <div className="flex flex-wrap items-center gap-2 bg-surface-2/30 px-4 py-3 text-xs text-muted">
                  Falling behind? Reschedule realistically:
                  {overdueGoals.map(([gid, title]) => (
                    <Link
                      key={gid}
                      to={`/goals/${gid}`}
                      className="font-medium text-primary hover:underline"
                    >
                      Adapt “{title}”
                    </Link>
                  ))}
                </div>
              </Section>
            )}

            {data.completedToday.length > 0 && (
              <Section
                title="Completed today"
                icon={CheckCircle2}
                count={data.completedToday.length}
              >
                {data.completedToday.map(row)}
              </Section>
            )}
          </div>

          <aside className="space-y-4">
            <Card className="p-4">
              <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
                <Clock className="size-3.5" /> Today’s workload
              </p>
              <p className="mt-2 text-2xl font-medium tabular">
                {formatMinutes(capacity.completedMinutes)}
                <span className="text-sm font-normal text-subtle">
                  {' '}
                  / {formatMinutes(capacity.totalMinutes)}
                </span>
              </p>
              <Progress
                value={usedPct}
                tone="success"
                className="mt-2"
                label="Time completed today"
              />
              <dl className="mt-4 space-y-2 text-xs">
                <div className="flex justify-between">
                  <dt className="text-subtle">Daily capacity (all active goals)</dt>
                  <dd className="tabular">{formatMinutes(capacity.totalMinutes)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-subtle">Scheduled today</dt>
                  <dd className="tabular">{formatMinutes(plannedToday)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-subtle">Overdue backlog</dt>
                  <dd className={overdueMinutes ? 'text-danger tabular' : 'tabular'}>
                    {formatMinutes(overdueMinutes)}
                  </dd>
                </div>
              </dl>
              {plannedToday + overdueMinutes > capacity.remainingMinutes && overdueMinutes > 0 && (
                <p className="mt-3 rounded-lg bg-warning-soft px-2.5 py-2 text-xs text-fg">
                  Today + overdue work exceeds the time you have left. Adapt the plan instead of
                  overloading the day.
                </p>
              )}
            </Card>
            {data.focus.length > 0 && (
              <Card className="p-4">
                <p className="text-xs font-medium text-muted">Suggested order (fits your time)</p>
                <ol className="mt-3 space-y-2">
                  {data.focus.map((t, i) => (
                    <li key={t.id} className="flex gap-2 text-[13px]">
                      <span className="w-4 shrink-0 text-subtle tabular">{i + 1}.</span>
                      <span className="min-w-0">
                        <span className="block truncate">{t.title}</span>
                        <span className="text-xs text-subtle">
                          {formatMinutes(t.estimatedMinutes)}
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
                <p className="mt-3 border-t border-border pt-3 text-xs text-subtle">
                  Ranked by overdue status, today’s schedule, tasks in progress, priority and goal
                  health. Later-milestone tasks stay blocked until earlier work is done.
                </p>
              </Card>
            )}
            <p className="px-1 text-xs text-subtle">
              {pluralize(data.goals.length, 'active goal')}
            </p>
          </aside>
        </div>
      )}
      {actions.dialogs}
    </div>
  );
}

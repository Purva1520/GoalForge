import { useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Flag,
  Flame,
  Lightbulb,
  ListChecks,
  Plus,
  Target,
  TrendingUp,
} from 'lucide-react';
import { api } from '../services/api.js';
import { useApi } from '../hooks/useApi.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useAuth } from '../context/AuthContext.jsx';
import { buttonVariants } from '../components/ui/button-variants.js';
import { Card, CardBody, CardHeader } from '../components/ui/card.jsx';
import { ErrorState } from '../components/ui/misc.jsx';
import { Skeleton } from '../components/ui/skeleton.jsx';
import { Badge } from '../components/ui/badge.jsx';
import { MetricCard } from '../components/dashboard/MetricCard.jsx';
import { WeeklyBars } from '../components/dashboard/WeeklyBars.jsx';
import { GoalCard } from '../components/goals/GoalCard.jsx';
import { TaskRow } from '../components/tasks/TaskRow.jsx';
import { RecommendedCard } from '../components/tasks/RecommendedCard.jsx';
import { useTaskActions } from '../components/tasks/useTaskActions.jsx';
import { diffDays, formatDate, formatDateLong, greeting, pluralize } from '../utils/format.js';
import { cn } from '../utils/cn.js';

async function loadDashboard() {
  const [overview, goals, today] = await Promise.all([
    api.analytics.overview(),
    api.goals.list(),
    api.tasks.today(),
  ]);
  return { overview, goals: goals.goals, today };
}

function WelcomeState({ name }) {
  const steps = [
    {
      icon: Target,
      title: 'Define',
      body: 'Describe a goal, your deadline and how much time you really have each day.',
    },
    {
      icon: ListChecks,
      title: 'Plan',
      body: 'Get milestones and specific tasks, scheduled so no day exceeds your time.',
    },
    {
      icon: TrendingUp,
      title: 'Achieve',
      body: 'Work from Today’s focus. Fall behind? Adapt the plan instead of starting over.',
    },
  ];
  return (
    <Card className="p-6 md:p-8">
      <h2 className="text-lg font-medium tracking-tight">Welcome to GoalForge, {name}</h2>
      <p className="mt-1 max-w-xl text-[13px] text-muted">
        Your dashboard fills in with real progress as you work. Start by turning one ambition into a
        plan.
      </p>
      <ol className="mt-6 grid gap-4 md:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.title} className="rounded-xl border border-border bg-surface-2/40 p-4">
            <s.icon className="size-4 text-primary" />
            <p className="mt-3 text-[13px] font-medium">
              {i + 1}. {s.title}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted">{s.body}</p>
          </li>
        ))}
      </ol>
      <Link
        to="/goals/new"
        className={cn(buttonVariants({ variant: 'primary', size: 'lg' }), 'mt-6')}
      >
        <Plus /> Create your first goal
      </Link>
    </Card>
  );
}

export default function Dashboard() {
  useDocumentTitle('Dashboard');
  const { user } = useAuth();
  const { data, error, loading, reload, setData } = useApi(loadDashboard, []);
  const refresh = useCallback(() => reload({ silent: true }), [reload]);
  const patchLocal = useCallback(
    (id, patch) =>
      setData(
        (d) =>
          d && {
            ...d,
            today: {
              ...d.today,
              focus: d.today.focus.map((t) => (t.id === id ? { ...t, ...patch } : t)),
            },
          },
      ),
    [setData],
  );
  const actions = useTaskActions({ refresh, patchLocal });

  const derived = useMemo(() => {
    if (!data) return null;
    const active = data.goals.filter((g) => g.status === 'active');
    const needsAttention = active
      .filter((g) => g.needsAdaptation)
      .sort(
        (a, b) => (a.health.status === 'behind' ? -1 : 1) - (b.health.status === 'behind' ? -1 : 1),
      );
    const upcoming = active
      .flatMap((g) =>
        g.milestones
          .filter((m) => m.status !== 'completed' && m.targetDate)
          .map((m) => ({ ...m, goalId: g.id, goalTitle: g.title })),
      )
      .sort((a, b) => (a.targetDate < b.targetDate ? -1 : 1))
      .slice(0, 5);
    return { active, needsAttention, upcoming };
  }, [data]);

  if (loading && !data) {
    return (
      <div className="space-y-6" role="status" aria-label="Loading dashboard">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <Skeleton className="h-72 lg:col-span-2" />
          <Skeleton className="h-72" />
        </div>
      </div>
    );
  }
  if (error && !data) return <ErrorState error={error} onRetry={reload} />;

  const { overview, today } = data;
  const firstName = user?.name?.split(' ')[0] ?? '';
  const insight = derived.needsAttention[0];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-medium tracking-tight">
            {greeting()}, {firstName}
          </h1>
          <p className="mt-1 text-[13px] text-muted">{formatDateLong(overview.date)}</p>
        </div>
        <Link to="/goals/new" className={buttonVariants({ variant: 'primary' })}>
          <Plus /> New goal
        </Link>
      </header>

      {data.goals.length === 0 ? (
        <WelcomeState name={firstName} />
      ) : (
        <>
          {insight && (
            <div
              className={cn(
                'flex flex-col gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between',
                insight.health.status === 'behind'
                  ? 'border-danger/30 bg-danger-soft'
                  : 'border-warning/30 bg-warning-soft',
              )}
              role="status"
            >
              <div className="flex items-start gap-2.5 text-[13px]">
                <Lightbulb
                  className={cn(
                    'mt-0.5 size-4 shrink-0',
                    insight.health.status === 'behind' ? 'text-danger' : 'text-warning',
                  )}
                />
                <p>
                  <span className="font-medium">
                    “{insight.title}” is{' '}
                    {insight.health.status === 'behind' ? 'behind schedule' : 'at risk'}.
                  </span>{' '}
                  <span className="text-muted">{insight.health.reasons[0]}</span>
                  {derived.needsAttention.length > 1 && (
                    <span className="text-muted">
                      {' '}
                      {pluralize(derived.needsAttention.length - 1, 'other goal')} also{' '}
                      {derived.needsAttention.length === 2 ? 'needs' : 'need'} attention.
                    </span>
                  )}
                </p>
              </div>
              <Link
                to={`/goals/${insight.id}`}
                className={cn(buttonVariants({ variant: 'secondary', size: 'sm' }), 'shrink-0')}
              >
                Review & adapt <ArrowRight />
              </Link>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <MetricCard
              label="Active goals"
              value={overview.activeGoals}
              icon={Target}
              hint={
                overview.completedGoals ? `${overview.completedGoals} completed` : 'In progress'
              }
            />
            <MetricCard
              label="Tasks completed"
              value={overview.tasks.completed}
              icon={CheckCircle2}
              hint={`${overview.completedLast7} in the last 7 days`}
            />
            <MetricCard
              label="Overall completion"
              value={`${overview.tasks.percent}%`}
              icon={TrendingUp}
              hint={`${overview.tasks.completed} of ${overview.tasks.total} roadmap tasks`}
            />
            <MetricCard
              label="Current streak"
              value={pluralize(overview.streak.current, 'day')}
              icon={Flame}
              accent={overview.streak.current ? 'text-warning' : undefined}
              hint={
                overview.streak.activeToday
                  ? 'Active today'
                  : overview.streak.current
                    ? 'Complete a task today to keep it'
                    : `Longest: ${pluralize(overview.streak.longest, 'day')}`
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <section className="space-y-3 xl:col-span-2" aria-labelledby="active-goals">
              <div className="flex items-center justify-between">
                <h2 id="active-goals" className="text-sm font-medium">
                  Active goals
                </h2>
                <Link to="/goals" className="text-xs text-muted hover:text-fg">
                  View all
                </Link>
              </div>
              {derived.active.length ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {derived.active.slice(0, 4).map((g) => (
                    <GoalCard key={g.id} goal={g} today={overview.date} />
                  ))}
                </div>
              ) : (
                <Card className="p-6 text-center text-[13px] text-muted">
                  No active goals.{' '}
                  <Link to="/goals/new" className="font-medium text-primary hover:underline">
                    Start a new one
                  </Link>
                  .
                </Card>
              )}
            </section>

            <section aria-labelledby="focus" className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 id="focus" className="text-sm font-medium">
                  Today’s focus
                </h2>
                <Link to="/today" className="text-xs text-muted hover:text-fg">
                  Open Today
                </Link>
              </div>
              {today.recommended ? (
                <RecommendedCard task={today.recommended} onUpdate={actions.update} compact />
              ) : (
                <Card className="p-4 text-[13px] text-muted">
                  <CheckCircle2 className="mb-2 size-4 text-success" />
                  Nothing due right now — you’re caught up.
                </Card>
              )}
              {today.focus.filter((t) => t.id !== today.recommended?.id).length > 0 && (
                <Card className="divide-y divide-border">
                  {today.focus
                    .filter((t) => t.id !== today.recommended?.id)
                    .slice(0, 4)
                    .map((t) => (
                      <TaskRow
                        key={t.id}
                        task={t}
                        today={today.date}
                        showGoal
                        onUpdate={actions.update}
                        onBreakdown={actions.openBreakdown}
                      />
                    ))}
                </Card>
              )}
            </section>
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <CardHeader
                title="Weekly activity"
                description="Roadmap tasks completed per day"
                action={
                  <Link to="/analytics" className="text-xs text-muted hover:text-fg">
                    Analytics
                  </Link>
                }
              />
              <CardBody>
                <WeeklyBars days={overview.last7Days} today={overview.date} />
              </CardBody>
            </Card>
            <Card>
              <CardHeader title="Upcoming milestones" icon={Flag} />
              <CardBody>
                {derived.upcoming.length ? (
                  <ul className="space-y-3">
                    {derived.upcoming.map((m) => {
                      const d = diffDays(overview.date, m.targetDate);
                      return (
                        <li key={m.id}>
                          <Link
                            to={`/goals/${m.goalId}`}
                            className="group flex items-start justify-between gap-3"
                          >
                            <span className="min-w-0">
                              <span className="block truncate text-[13px] font-medium group-hover:text-primary">
                                {m.title}
                              </span>
                              <span className="block truncate text-xs text-subtle">
                                {m.goalTitle} · {m.percent}%
                              </span>
                            </span>
                            <Badge tone={d < 0 ? 'danger' : d <= 3 ? 'warning' : 'outline'}>
                              {d < 0 ? `${-d}d late` : formatDate(m.targetDate)}
                            </Badge>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="text-[13px] text-muted">No upcoming milestones.</p>
                )}
              </CardBody>
            </Card>
          </div>
        </>
      )}
      {actions.dialogs}
    </div>
  );
}

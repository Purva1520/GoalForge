import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, BarChart3, CheckCircle2, Flame, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { useApi } from '../hooks/useApi.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { Card, CardBody, CardHeader } from '../components/ui/card.jsx';
import { EmptyState, ErrorState } from '../components/ui/misc.jsx';
import { Skeleton } from '../components/ui/skeleton.jsx';
import { Progress } from '../components/ui/progress.jsx';
import { MetricCard } from '../components/dashboard/MetricCard.jsx';
import { Heatmap } from '../components/analytics/Heatmap.jsx';
import { HealthBadge } from '../components/goals/HealthBadge.jsx';
import { formatDate, formatMinutes, pluralize } from '../utils/format.js';

const axis = { fontSize: 11, fill: 'var(--subtle)' };

function ChartTooltip({ active, payload, label, labelFormatter, unit = 'completed' }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-border bg-surface-2 px-2.5 py-1.5 text-xs shadow-card">
      <p className="text-subtle">{labelFormatter ? labelFormatter(label) : label}</p>
      <p className="font-medium text-fg tabular">
        {payload[0].value} {unit}
      </p>
    </div>
  );
}

async function load() {
  const [overview, activity] = await Promise.all([
    api.analytics.overview(),
    api.analytics.activity(),
  ]);
  return { overview, activity };
}

export default function Analytics() {
  useDocumentTitle('Analytics');
  const { data, error, loading, reload } = useApi(load, []);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-7 w-40" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }
  if (error && !data) return <ErrorState error={error} onRetry={reload} />;

  const { overview, activity } = data;
  const pie = [
    { name: 'Completed', value: overview.tasks.completed, color: 'var(--success)' },
    { name: 'In progress', value: overview.tasks.inProgress, color: 'var(--primary)' },
    { name: 'Pending', value: overview.tasks.pending, color: 'var(--surface-3)' },
  ];
  const empty = overview.tasks.total === 0;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl font-medium tracking-tight">Analytics</h1>
        <p className="mt-1 text-[13px] text-muted">
          Calculated from your actual task completions — nothing estimated or simulated.
        </p>
      </header>

      {empty ? (
        <EmptyState
          icon={BarChart3}
          className="rounded-xl border border-dashed border-border"
          title="No data yet"
          description="Analytics appear once you have a goal and start completing tasks."
          action={
            <Link to="/goals/new" className="text-[13px] font-medium text-primary hover:underline">
              Create a goal
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <MetricCard
              label="Completed (7 days)"
              value={overview.completedLast7}
              icon={CheckCircle2}
              hint={`${formatMinutes(overview.minutesLast7)} of planned work`}
            />
            <MetricCard
              label="Current streak"
              value={pluralize(activity.streak.current, 'day')}
              icon={Flame}
              accent={activity.streak.current ? 'text-warning' : undefined}
              hint={
                activity.streak.activeToday ? 'Active today' : 'Complete a task today to extend it'
              }
            />
            <MetricCard
              label="Longest streak"
              value={pluralize(activity.streak.longest, 'day')}
              icon={Trophy}
              hint="Consecutive days with a completion"
            />
            <MetricCard
              label="Overall completion"
              value={`${overview.tasks.percent}%`}
              icon={Activity}
              hint={`${overview.tasks.completed} of ${overview.tasks.total} tasks`}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader title="Last 7 days" description="Roadmap tasks completed per day" />
              <CardBody className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={overview.last7Days}
                    margin={{ top: 4, right: 4, left: -24, bottom: 0 }}
                  >
                    <CartesianGrid vertical={false} stroke="var(--border)" />
                    <XAxis
                      dataKey="date"
                      tickFormatter={(d) => formatDate(d, { weekday: 'short' })}
                      tick={axis}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis allowDecimals={false} tick={axis} axisLine={false} tickLine={false} />
                    <Tooltip
                      cursor={{ fill: 'var(--surface-2)' }}
                      content={
                        <ChartTooltip
                          labelFormatter={(d) =>
                            formatDate(d, { weekday: 'long', month: 'short', day: 'numeric' })
                          }
                        />
                      }
                    />
                    <Bar
                      dataKey="count"
                      fill="var(--primary)"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={36}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardBody>
            </Card>
            <Card>
              <CardHeader title="Weekly completions" description="Last 8 weeks (Mon–Sun)" />
              <CardBody className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={overview.weekly}
                    margin={{ top: 4, right: 4, left: -24, bottom: 0 }}
                  >
                    <CartesianGrid vertical={false} stroke="var(--border)" />
                    <XAxis
                      dataKey="weekStart"
                      tickFormatter={(d) => formatDate(d)}
                      tick={axis}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis allowDecimals={false} tick={axis} axisLine={false} tickLine={false} />
                    <Tooltip
                      cursor={{ fill: 'var(--surface-2)' }}
                      content={<ChartTooltip labelFormatter={(d) => `Week of ${formatDate(d)}`} />}
                    />
                    <Bar
                      dataKey="count"
                      fill="var(--primary)"
                      fillOpacity={0.75}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={36}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardBody>
            </Card>
          </div>

          <Card>
            <CardHeader
              title="Activity"
              description="Each square is a day; darker means more tasks completed"
            />
            <CardBody>
              <Heatmap heatmap={activity.heatmap} />
            </CardBody>
          </Card>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
            <Card>
              <CardHeader title="Goal progress" />
              <CardBody>
                <ul className="space-y-4">
                  {overview.goals.map((g) => (
                    <li key={g.id}>
                      <div className="mb-1.5 flex items-center justify-between gap-3">
                        <Link
                          to={`/goals/${g.id}`}
                          className="min-w-0 truncate text-[13px] font-medium hover:text-primary"
                        >
                          {g.title}
                        </Link>
                        <span className="flex shrink-0 items-center gap-2">
                          <HealthBadge health={g.health} />
                          <span className="w-10 text-right text-xs text-muted tabular">
                            {g.percent}%
                          </span>
                        </span>
                      </div>
                      <Progress
                        value={g.percent}
                        tone={g.status === 'completed' ? 'success' : 'primary'}
                        label={`${g.title} progress`}
                      />
                      <p className="mt-1 text-[11px] text-subtle tabular">
                        {g.completed} of {g.total} tasks
                      </p>
                    </li>
                  ))}
                </ul>
              </CardBody>
            </Card>
            <Card>
              <CardHeader
                title="Completed vs pending"
                description="Across active and completed goals"
              />
              <CardBody>
                <div className="relative h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pie}
                        dataKey="value"
                        innerRadius="62%"
                        outerRadius="90%"
                        paddingAngle={2}
                        stroke="none"
                        isAnimationActive={false}
                      >
                        {pie.map((p) => (
                          <Cell key={p.name} fill={p.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        content={({ active, payload }) =>
                          active && payload?.length ? (
                            <ChartTooltip
                              active
                              payload={payload}
                              label={payload[0].name}
                              unit="tasks"
                            />
                          ) : null
                        }
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-xl font-medium tabular">{overview.tasks.percent}%</span>
                    <span className="text-[11px] text-subtle">done</span>
                  </div>
                </div>
                <ul className="mt-3 space-y-1.5 text-xs">
                  {pie.map((p) => (
                    <li key={p.name} className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-muted">
                        <span className="size-2.5 rounded-sm" style={{ background: p.color }} />
                        {p.name}
                      </span>
                      <span className="tabular">{p.value}</span>
                    </li>
                  ))}
                </ul>
              </CardBody>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  CalendarCheck2,
  CheckCircle2,
  HeartPulse,
  ListChecks,
  RefreshCcw,
  Split,
  Target,
  TrendingUp,
  Wand2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { Logo } from '../components/layout/Logo.jsx';
import { buttonVariants } from '../components/ui/button-variants.js';
import { Badge } from '../components/ui/badge.jsx';
import { Card } from '../components/ui/card.jsx';
import { GoalCard } from '../components/goals/GoalCard.jsx';
import { TaskRow } from '../components/tasks/TaskRow.jsx';
import { MetricCard } from '../components/dashboard/MetricCard.jsx';
import { addDays, todayLocal } from '../utils/format.js';
import { cn } from '../utils/cn.js';

// ---- Clearly labelled sample data rendered with the real application components ----
const today = todayLocal();
const sampleGoals = [
  {
    id: 's1',
    title: 'Master Java DSA in 60 days',
    category: 'learning',
    status: 'active',
    targetDate: addDays(today, 41),
    dailyAvailableMinutes: 120,
    currentMilestoneId: 'm2',
    milestones: [{ id: 'm2', title: 'Trees & graphs' }],
    progress: { completed: 14, total: 36, percent: 39, remainingMinutes: 2460 },
    health: { status: 'on_track', reasons: ['Sample: 41h of work left with 82h available.'] },
  },
  {
    id: 's2',
    title: 'Build a portfolio website',
    category: 'project',
    status: 'active',
    targetDate: addDays(today, 6),
    dailyAvailableMinutes: 60,
    currentMilestoneId: 'm3',
    milestones: [{ id: 'm3', title: 'Build the core' }],
    progress: { completed: 5, total: 12, percent: 42, remainingMinutes: 480 },
    health: { status: 'at_risk', reasons: ['Sample: 2 overdue tasks.'] },
  },
];
const sampleTasks = [
  {
    id: 't1',
    goalId: 's1',
    goalTitle: 'Master Java DSA',
    title: 'Implement BFS and DFS on an adjacency list',
    status: 'in_progress',
    priority: 'high',
    estimatedMinutes: 60,
    scheduledDate: today,
    checklist: [
      { id: 'c1', title: 'a', done: true },
      { id: 'c2', title: 'b', done: false },
    ],
    description: '',
    completionCriteria: '',
  },
  {
    id: 't2',
    goalId: 's2',
    goalTitle: 'Portfolio website',
    title: 'Build the projects grid section',
    status: 'pending',
    priority: 'medium',
    estimatedMinutes: 45,
    scheduledDate: addDays(today, -1),
    checklist: [],
    description: '',
    completionCriteria: '',
  },
  {
    id: 't3',
    goalId: 's1',
    goalTitle: 'Master Java DSA',
    title: 'Solve 3 binary tree traversal problems',
    status: 'completed',
    priority: 'medium',
    estimatedMinutes: 40,
    scheduledDate: today,
    checklist: [],
    description: '',
    completionCriteria: '',
  },
];

const FEATURES = [
  {
    icon: Wand2,
    title: 'AI roadmaps you can edit',
    body: 'Describe a goal and constraints. Get milestones and specific tasks with completion criteria — review and edit before saving.',
  },
  {
    icon: RefreshCcw,
    title: 'Adaptive replanning',
    body: 'Fell behind? A deterministic scheduler redistributes unfinished work within your real daily time, and tells you when a deadline no longer fits.',
  },
  {
    icon: CalendarCheck2,
    title: 'Today’s focus',
    body: 'A transparent ranking of overdue, scheduled and in-progress work across goals — with the reasons shown, no AI call required.',
  },
  {
    icon: Split,
    title: 'Break it down',
    body: 'When a task feels too big, split it into 2–5 concrete steps stored as a checklist inside the task.',
  },
  {
    icon: HeartPulse,
    title: 'Honest goal health',
    body: 'On Track, At Risk or Behind Schedule — from overdue work, remaining effort and time left, with the rule that triggered it.',
  },
  {
    icon: BarChart3,
    title: 'Real analytics',
    body: 'Streaks, weekly completions and a 12-week heatmap computed from tasks you actually completed.',
  },
];

function ProductPreview() {
  return (
    <div className="relative mx-auto mt-14 max-w-5xl text-left">
      <div
        className="absolute -inset-x-6 -top-6 -bottom-6 -z-10 rounded-[28px] opacity-70"
        style={{
          background: 'radial-gradient(60% 50% at 50% 0%, var(--primary-soft), transparent 70%)',
        }}
        aria-hidden
      />
      <div className="overflow-hidden rounded-2xl border border-border bg-bg shadow-card">
        <div className="flex items-center justify-between border-b border-border bg-sidebar px-4 py-2.5">
          <div className="flex gap-1.5" aria-hidden>
            <span className="size-2.5 rounded-full bg-surface-3" />
            <span className="size-2.5 rounded-full bg-surface-3" />
            <span className="size-2.5 rounded-full bg-surface-3" />
          </div>
          <Badge tone="warning">Sample data — illustrative preview</Badge>
        </div>
        <div className="pointer-events-none grid gap-4 p-4 select-none md:grid-cols-5 md:p-6" inert>
          <div className="space-y-4 md:col-span-3">
            <div className="grid grid-cols-3 gap-3">
              <MetricCard label="Active goals" value="2" icon={Target} />
              <MetricCard label="Completion" value="40%" icon={TrendingUp} />
              <MetricCard label="Streak" value="6 days" icon={CheckCircle2} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {sampleGoals.map((g) => (
                <GoalCard key={g.id} goal={g} today={today} as="div" />
              ))}
            </div>
          </div>
          <div className="space-y-3 md:col-span-2">
            <Card className="p-4">
              <p className="flex items-center gap-1.5 text-xs font-medium text-primary">
                <RefreshCcw className="size-3.5" /> Plan adapted
              </p>
              <p className="mt-1.5 text-[13px] text-fg">
                7 tasks rescheduled after 3 missed days. Remaining work fits the deadline at 75
                min/day.
              </p>
              <div className="mt-3 space-y-1.5 text-xs">
                {[
                  ['Projects grid section', 'Yesterday', 'Today'],
                  ['Contact form', 'Today', 'Tomorrow'],
                ].map(([t, a, b]) => (
                  <div key={t} className="flex items-center justify-between gap-2">
                    <span className="truncate text-muted">{t}</span>
                    <span className="shrink-0 tabular">
                      <span className="text-danger line-through">{a}</span> →{' '}
                      <span className="text-fg">{b}</span>
                    </span>
                  </div>
                ))}
              </div>
            </Card>
            <Card className="divide-y divide-border">
              <p className="px-4 py-2.5 text-xs font-medium text-muted">Today’s focus</p>
              {sampleTasks.map((t) => (
                <TaskRow key={t.id} task={t} today={today} showGoal readOnly />
              ))}
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Landing() {
  useDocumentTitle(null);
  const { status } = useAuth();
  const authed = status === 'authenticated';

  return (
    <div className="min-h-dvh overflow-x-hidden">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 md:px-6">
        <Logo />
        <nav className="flex items-center gap-2">
          {authed ? (
            <Link to="/dashboard" className={buttonVariants({ variant: 'primary' })}>
              Open dashboard <ArrowRight />
            </Link>
          ) : (
            <>
              <Link to="/login" className={buttonVariants({ variant: 'ghost' })}>
                Log in
              </Link>
              <Link to="/register" className={buttonVariants({ variant: 'primary' })}>
                Get started
              </Link>
            </>
          )}
        </nav>
      </header>

      <main>
        <section className="px-4 pt-14 text-center md:px-6 md:pt-24">
          <Badge tone="primary" className="mx-auto">
            <RefreshCcw /> Adaptive goal planning
          </Badge>
          <h1 className="mx-auto mt-5 max-w-3xl text-4xl font-semibold tracking-tight text-balance md:text-6xl">
            Turn ambitions into actions.
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-[15px] leading-relaxed text-muted text-pretty">
            GoalForge turns a goal like “learn DSA in 60 days” into milestones and daily tasks that
            fit the time you actually have — and re-plans honestly when life gets in the way.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              to={authed ? '/goals/new' : '/register'}
              className={buttonVariants({ variant: 'primary', size: 'lg' })}
            >
              Get started — it’s free <ArrowRight />
            </Link>
            <a href="#how" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
              How it works
            </a>
          </div>
          <ProductPreview />
        </section>

        <section id="how" className="mx-auto max-w-5xl scroll-mt-8 px-4 py-24 md:px-6">
          <h2 className="text-center text-2xl font-semibold tracking-tight">
            Three steps. No guesswork.
          </h2>
          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            {[
              {
                icon: Target,
                t: 'Define',
                b: 'Your goal, deadline, daily minutes, experience level and constraints.',
              },
              {
                icon: ListChecks,
                t: 'Plan',
                b: 'AI drafts milestones and tasks; GoalForge’s scheduler assigns every date within your daily budget.',
              },
              {
                icon: TrendingUp,
                t: 'Achieve',
                b: 'Work from Today, track progress, and adapt the plan whenever reality changes.',
              },
            ].map((s, i) => (
              <li key={s.t} className="rounded-xl border border-border bg-surface p-5">
                <div className="flex items-center gap-2">
                  <span className="flex size-7 items-center justify-center rounded-lg bg-primary-soft text-xs font-semibold text-primary">
                    {i + 1}
                  </span>
                  <s.icon className="size-4 text-subtle" />
                </div>
                <h3 className="mt-4 text-sm font-medium">{s.t}</h3>
                <p className="mt-1 text-[13px] leading-relaxed text-muted">{s.b}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mx-auto max-w-5xl px-4 pb-24 md:px-6">
          <h2 className="text-2xl font-semibold tracking-tight">
            Built for plans that survive real life
          </h2>
          <p className="mt-2 max-w-xl text-[13px] text-muted">
            AI is used where it helps — drafting and simplifying. Scheduling, health and
            recommendations are deterministic and explainable.
          </p>
          <div className="mt-8 grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="bg-surface p-5">
                <f.icon className="size-4 text-primary" />
                <h3 className="mt-3 text-sm font-medium">{f.title}</h3>
                <p className="mt-1 text-[13px] leading-relaxed text-muted">{f.body}</p>
              </div>
            ))}
          </div>
          <div className="mt-16 flex flex-col items-center gap-4 rounded-2xl border border-border bg-surface px-6 py-12 text-center">
            <h2 className="text-xl font-semibold tracking-tight">Start with one goal.</h2>
            <p className="max-w-md text-[13px] text-muted">
              Five minutes from now you could have a realistic plan and your first task for today.
            </p>
            <Link
              to={authed ? '/goals/new' : '/register'}
              className={cn(buttonVariants({ variant: 'primary', size: 'lg' }))}
            >
              Create your roadmap <ArrowRight />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-xs text-subtle md:px-6">
          <Logo className="scale-90" />
          <p>GoalForge — a portfolio project. Built with React, Express, MongoDB and Gemini.</p>
        </div>
      </footer>
    </div>
  );
}

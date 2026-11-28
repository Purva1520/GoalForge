import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Archive,
  ArchiveRestore,
  CalendarClock,
  Clock,
  History,
  MoreHorizontal,
  Pencil,
  RefreshCcw,
  Target,
  Trash2,
  Trophy,
} from 'lucide-react';
import { api } from '../services/api.js';
import { useApi } from '../hooks/useApi.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { usePageCrumb } from '../context/LayoutContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { Button } from '../components/ui/button.jsx';
import { buttonVariants } from '../components/ui/button-variants.js';
import { Card, CardBody, CardHeader } from '../components/ui/card.jsx';
import { Progress } from '../components/ui/progress.jsx';
import { Badge } from '../components/ui/badge.jsx';
import { Dialog } from '../components/ui/dialog.jsx';
import { ConfirmDialog } from '../components/ui/confirm-dialog.jsx';
import { EmptyState, ErrorState } from '../components/ui/misc.jsx';
import { Skeleton } from '../components/ui/skeleton.jsx';
import { Field, Input, Select, Textarea } from '../components/ui/input.jsx';
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownSeparator,
  DropdownTrigger,
} from '../components/ui/dropdown.jsx';
import { HealthBadge } from '../components/goals/HealthBadge.jsx';
import { HEALTH_META } from '../components/goals/healthMeta.js';
import { AiSourceBadge } from '../components/goals/AiSourceBadge.jsx';
import { MilestoneTimeline } from '../components/roadmap/MilestoneTimeline.jsx';
import { AdaptPlanDialog } from '../components/roadmap/AdaptPlanDialog.jsx';
import { useTaskActions } from '../components/tasks/useTaskActions.jsx';
import { CATEGORIES, categoryMeta, EXPERIENCE } from '../utils/constants.js';
import {
  daysLeftLabel,
  formatDate,
  formatMinutes,
  relativeTime,
  todayLocal,
} from '../utils/format.js';
import { cn } from '../utils/cn.js';

function EditGoalDialog({ goal, open, onOpenChange, onSaved }) {
  const [v, setV] = useState({
    title: goal.title,
    description: goal.description,
    category: goal.category,
    constraints: goal.constraints,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const save = async (e) => {
    e.preventDefault();
    if (v.title.trim().length < 3) return setError('Title needs at least 3 characters.');
    setBusy(true);
    try {
      const { goal: g } = await api.goals.update(goal.id, v);
      onSaved(g);
      toast.success('Goal updated');
      onOpenChange(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Edit goal"
      description="Deadline and daily time are changed through Review & adapt plan, so the schedule stays consistent."
    >
      <form onSubmit={save} className="space-y-4">
        <Field label="Title" htmlFor="g-title">
          <Input
            id="g-title"
            value={v.title}
            onChange={(e) => setV({ ...v, title: e.target.value })}
            maxLength={140}
          />
        </Field>
        <Field label="Description" htmlFor="g-desc">
          <Textarea
            id="g-desc"
            value={v.description}
            onChange={(e) => setV({ ...v, description: e.target.value })}
            maxLength={2000}
          />
        </Field>
        <Field label="Category" htmlFor="g-cat">
          <Select
            id="g-cat"
            value={v.category}
            onChange={(e) => setV({ ...v, category: e.target.value })}
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Constraints" htmlFor="g-con" optional>
          <Textarea
            id="g-con"
            rows={2}
            value={v.constraints}
            onChange={(e) => setV({ ...v, constraints: e.target.value })}
            maxLength={1000}
          />
        </Field>
        {error && <p className="text-[13px] text-danger">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={busy}>
            Save
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading goal">
      <Skeleton className="h-7 w-72" />
      <Skeleton className="h-28 w-full" />
      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
        <Skeleton className="h-60" />
      </div>
    </div>
  );
}

export default function GoalDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const today = todayLocal(user?.timezone);
  const { data, error, loading, reload, setData } = useApi(
    () => api.goals.get(id).then((r) => r.goal),
    [id],
  );
  const goal = data;
  useDocumentTitle(goal?.title ?? 'Goal');
  usePageCrumb(goal?.title);

  const [adaptOpen, setAdaptOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirm, setConfirm] = useState(null); // 'delete' | 'archive'

  const refresh = useCallback(() => reload({ silent: true }), [reload]);
  const patchLocal = useCallback(
    (taskId, patch) =>
      setData(
        (g) =>
          g && {
            ...g,
            tasks: g.tasks.map((t) =>
              t.id === taskId
                ? {
                    ...t,
                    ...patch,
                    checklist: patch.checklist
                      ? patch.checklist.map((c) => ({ ...c, id: c._id }))
                      : t.checklist,
                  }
                : t,
            ),
          },
      ),
    [setData],
  );
  const actions = useTaskActions({ refresh, patchLocal, milestones: goal?.milestones, goalId: id });

  if (loading && !goal) return <DetailSkeleton />;
  if (error && !goal) {
    return error.status === 404 ? (
      <EmptyState
        icon={Target}
        title="Goal not found"
        description="It may have been deleted, or it belongs to another account."
        action={
          <Link to="/goals" className={buttonVariants({ variant: 'secondary' })}>
            Back to goals
          </Link>
        }
      />
    ) : (
      <ErrorState error={error} onRetry={reload} />
    );
  }

  const cat = categoryMeta(goal.category);
  const archived = goal.status === 'archived';
  const completed = goal.status === 'completed';
  const readOnly = archived;
  const health = goal.health;
  const healthMeta = HEALTH_META[health.status];
  const progressTone = completed
    ? 'success'
    : health.status === 'behind'
      ? 'danger'
      : health.status === 'at_risk'
        ? 'warning'
        : 'primary';

  const renameMilestone = async (milestoneId, title) => {
    try {
      const { goal: g } = await api.goals.update(goal.id, {
        milestones: [{ id: milestoneId, title }],
      });
      setData(g);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const setStatus = async (status) => {
    const { goal: g } = await api.goals.update(goal.id, { status });
    setData(g);
    toast.success(status === 'archived' ? 'Goal archived' : 'Goal restored');
  };

  const remove = async () => {
    await api.goals.remove(goal.id);
    toast.success('Goal deleted');
    navigate('/goals', { replace: true });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Badge tone="outline">
              <cat.icon /> {cat.label}
            </Badge>
            <Badge tone="outline">
              {EXPERIENCE.find((e) => e.value === goal.experienceLevel)?.label}
            </Badge>
            {archived ? <Badge tone="muted">Archived</Badge> : <HealthBadge health={health} />}
            <AiSourceBadge source={goal.aiSource} />
          </div>
          <h1 className="text-xl font-medium tracking-tight text-balance">{goal.title}</h1>
          {goal.description && (
            <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-muted">
              {goal.description}
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {!archived && !completed && (
            <Button
              variant={goal.needsAdaptation ? 'primary' : 'secondary'}
              onClick={() => setAdaptOpen(true)}
              disabled={!goal.progress.total}
            >
              <RefreshCcw /> Review & adapt plan
            </Button>
          )}
          <Dropdown>
            <DropdownTrigger asChild>
              <Button variant="secondary" size="icon" aria-label="Goal actions">
                <MoreHorizontal />
              </Button>
            </DropdownTrigger>
            <DropdownContent>
              {!archived && (
                <DropdownItem icon={Pencil} onSelect={() => setEditOpen(true)}>
                  Edit goal
                </DropdownItem>
              )}
              {archived ? (
                <DropdownItem icon={ArchiveRestore} onSelect={() => setStatus('active')}>
                  Restore goal
                </DropdownItem>
              ) : (
                <DropdownItem icon={Archive} onSelect={() => setConfirm('archive')}>
                  Archive goal
                </DropdownItem>
              )}
              <DropdownSeparator />
              <DropdownItem icon={Trash2} danger onSelect={() => setConfirm('delete')}>
                Delete goal
              </DropdownItem>
            </DropdownContent>
          </Dropdown>
        </div>
      </header>

      {completed && (
        <div className="flex items-start gap-3 rounded-xl border border-success/25 bg-success-soft px-4 py-3">
          <Trophy className="mt-0.5 size-5 shrink-0 text-success" />
          <div className="text-[13px]">
            <p className="font-medium">
              Goal completed{goal.completedAt ? ` ${relativeTime(goal.completedAt)}` : ''}.
            </p>
            <p className="text-muted">
              Every roadmap task is done. Review the finished roadmap below — reopening any task
              returns the goal to active.
            </p>
          </div>
        </div>
      )}

      {!archived && !completed && goal.needsAdaptation && (
        <div
          className={cn(
            'flex flex-col gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between',
            health.status === 'behind'
              ? 'border-danger/30 bg-danger-soft'
              : 'border-warning/30 bg-warning-soft',
          )}
        >
          <div className="text-[13px]">
            <p className="font-medium">{healthMeta.label}</p>
            <p className="text-muted">{health.reasons.join(' ')}</p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => setAdaptOpen(true)}>
            Adapt plan
          </Button>
        </div>
      )}

      {/* Progress strip */}
      <Card className="p-4">
        <div className="flex items-center justify-between text-[13px]">
          <span className="text-muted tabular">
            {goal.progress.completed} of {goal.progress.total} tasks complete
          </span>
          <span className="font-medium tabular">{goal.progress.percent}%</span>
        </div>
        <Progress
          value={goal.progress.percent}
          tone={progressTone}
          className="mt-2 h-2"
          label="Goal progress"
        />
        <dl className="mt-4 grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
          <div>
            <dt className="flex items-center gap-1 text-subtle">
              <CalendarClock className="size-3.5" /> Deadline
            </dt>
            <dd className="mt-0.5 text-[13px] font-medium">
              {formatDate(goal.targetDate, { month: 'short', day: 'numeric', year: 'numeric' })}
            </dd>
            <dd className="text-subtle">
              {completed ? 'Done' : daysLeftLabel(goal.targetDate, today)}
            </dd>
          </div>
          <div>
            <dt className="flex items-center gap-1 text-subtle">
              <Clock className="size-3.5" /> Daily time
            </dt>
            <dd className="mt-0.5 text-[13px] font-medium">{goal.dailyAvailableMinutes} min</dd>
          </div>
          <div>
            <dt className="text-subtle">Remaining work</dt>
            <dd className="mt-0.5 text-[13px] font-medium tabular">
              {formatMinutes(goal.progress.remainingMinutes)}
            </dd>
            <dd className="text-subtle">of {formatMinutes(goal.progress.totalMinutes)}</dd>
          </div>
          <div>
            <dt className="text-subtle">Overdue</dt>
            <dd
              className={cn(
                'mt-0.5 text-[13px] font-medium tabular',
                goal.overdueCount > 0 && 'text-danger',
              )}
            >
              {goal.overdueCount} tasks
            </dd>
          </div>
        </dl>
      </Card>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <MilestoneTimeline
          goal={goal}
          tasks={goal.tasks}
          today={today}
          actions={actions}
          onRenameMilestone={renameMilestone}
          readOnly={readOnly}
        />

        <aside className="space-y-4">
          <Card>
            <CardHeader title="Plan health" />
            <CardBody className="space-y-3 text-[13px]">
              {archived ? (
                <Badge tone="muted">Archived</Badge>
              ) : (
                <HealthBadge health={health} showTooltip={false} />
              )}
              <ul className="space-y-1.5 text-muted">
                {health.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
              <p className="border-t border-border pt-3 text-xs text-subtle">
                Health is rule-based: overdue work, remaining effort versus the time you have left
                at your daily budget, and the deadline.
              </p>
            </CardBody>
          </Card>

          {(goal.summary || goal.strategy) && (
            <Card>
              <CardHeader title="Strategy" />
              <CardBody className="space-y-2 text-[13px] leading-relaxed text-muted">
                {goal.summary && <p>{goal.summary}</p>}
                {goal.strategy && <p>{goal.strategy}</p>}
                {goal.constraints && (
                  <p className="text-xs">
                    <span className="font-medium text-fg">Constraints:</span> {goal.constraints}
                  </p>
                )}
              </CardBody>
            </Card>
          )}

          <Card>
            <CardHeader title="Adaptation history" icon={History} />
            <CardBody>
              {goal.adaptationHistory.length ? (
                <ol className="space-y-3">
                  {goal.adaptationHistory.slice(0, 6).map((a) => (
                    <li key={a.id} className="border-l-2 border-border pl-3 text-xs">
                      <p className="font-medium text-fg">
                        {a.rescheduledCount} task{a.rescheduledCount === 1 ? '' : 's'} rescheduled
                        <span className="ml-1.5 font-normal text-subtle">{relativeTime(a.at)}</span>
                      </p>
                      {a.reason && <p className="mt-0.5 text-muted">“{a.reason}”</p>}
                      <p className="mt-0.5 text-subtle">
                        {a.previousDailyMinutes !== a.newDailyMinutes &&
                          `${a.previousDailyMinutes}→${a.newDailyMinutes} min/day. `}
                        {a.previousTargetDate !== a.newTargetDate &&
                          `Deadline ${formatDate(a.previousTargetDate)}→${formatDate(a.newTargetDate)}. `}
                        {a.appliedSuggestions > 0 &&
                          `${a.appliedSuggestions} suggestion(s) applied.`}
                      </p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-[13px] text-muted">
                  No adaptations yet. When life gets in the way, use Review & adapt plan to
                  reschedule realistically.
                </p>
              )}
            </CardBody>
          </Card>
        </aside>
      </div>

      {actions.dialogs}
      {adaptOpen && (
        <AdaptPlanDialog
          open={adaptOpen}
          onOpenChange={setAdaptOpen}
          goal={goal}
          onApplied={(g) => setData(g)}
        />
      )}
      {editOpen && (
        <EditGoalDialog goal={goal} open={editOpen} onOpenChange={setEditOpen} onSaved={setData} />
      )}
      <ConfirmDialog
        open={confirm === 'delete'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Delete this goal?"
        description={`“${goal.title}” and all ${goal.progress.total} of its tasks will be permanently deleted, including completion history. This cannot be undone.`}
        confirmLabel="Delete goal"
        onConfirm={remove}
      />
      <ConfirmDialog
        open={confirm === 'archive'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Archive this goal?"
        description="Archived goals disappear from Today and the dashboard. Nothing is deleted and you can restore it any time."
        confirmLabel="Archive"
        tone="primary"
        onConfirm={() => setStatus('archived')}
      />
    </div>
  );
}

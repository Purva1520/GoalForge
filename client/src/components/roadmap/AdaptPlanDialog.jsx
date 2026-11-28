import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Lightbulb,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { api } from '../../services/api.js';
import { Dialog } from '../ui/dialog.jsx';
import { Button } from '../ui/button.jsx';
import { Field, Input, Textarea } from '../ui/input.jsx';
import { Badge } from '../ui/badge.jsx';
import { ErrorState, TaskCheck } from '../ui/misc.jsx';
import { Skeleton } from '../ui/skeleton.jsx';
import { AiSourceBadge } from '../goals/AiSourceBadge.jsx';
import { formatDate, formatMinutes, pluralize } from '../../utils/format.js';
import { cn } from '../../utils/cn.js';

const SUGGESTION_LABEL = { split: 'Split', simplify: 'Simplify', deprioritize: 'Deprioritize' };

function suggestionDetail(s, taskTitle) {
  if (s.type === 'split')
    return `“${taskTitle}” into ${s.parts.map((p) => `${p.title} (${formatMinutes(p.estimatedMinutes)})`).join(', ')}`;
  if (s.type === 'simplify')
    return `“${taskTitle}” down to ${formatMinutes(s.newEstimatedMinutes)}${s.newTitle ? `, renamed “${s.newTitle}”` : ''}`;
  return `“${taskTitle}” — low priority, worked last in its milestone`;
}

/**
 * Mounted fresh each time it opens, so state always starts from the current goal.
 * Review & Adapt Plan. Flow: configure → preview (deterministic schedule, optional AI
 * suggestions the user opts into) → explicit apply. Nothing is written until Apply.
 */
export function AdaptPlanDialog({ open, onOpenChange, goal, onApplied }) {
  const [step, setStep] = useState('configure');
  const [form, setForm] = useState({
    reason: '',
    dailyMinutes: goal.dailyAvailableMinutes,
    targetDate: goal.targetDate,
    ai: false,
  });
  const [preview, setPreview] = useState(null);
  const [ai, setAi] = useState(null);
  const [accepted, setAccepted] = useState(new Set());
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState(null);

  const acceptedSuggestions = useMemo(
    () => (ai?.suggestions ?? []).filter((s) => accepted.has(s.taskId)),
    [ai, accepted],
  );

  const runPreview = async (over = {}, { withAi = false } = {}) => {
    const next = { ...form, ...over };
    setForm(next);
    setLoading(true);
    setError(null);
    try {
      const res = await api.goals.previewAdaptation(goal.id, {
        reason: next.reason,
        dailyMinutes: Number(next.dailyMinutes),
        targetDate: next.targetDate,
        includeAiSuggestions: withAi,
        suggestions: over.suggestions ?? acceptedSuggestions,
      });
      setPreview(res);
      if (withAi) setAi(res.ai);
      setStep('preview');
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  const toggleSuggestion = (s) => {
    const next = new Set(accepted);
    if (next.has(s.taskId)) next.delete(s.taskId);
    else next.add(s.taskId);
    setAccepted(next);
    runPreview({ suggestions: ai.suggestions.filter((x) => next.has(x.taskId)) });
  };

  const apply = async () => {
    setApplying(true);
    setError(null);
    try {
      const res = await api.goals.applyAdaptation(goal.id, {
        fingerprint: preview.fingerprint,
        reason: form.reason,
        dailyMinutes: Number(form.dailyMinutes),
        targetDate: form.targetDate,
        suggestions: acceptedSuggestions,
      });
      toast.success(`Plan adapted — ${pluralize(res.rescheduledCount, 'task')} rescheduled`);
      onApplied?.(res.goal);
      onOpenChange(false);
    } catch (err) {
      if (err.code === 'PLAN_CHANGED') {
        toast.warning('Your plan changed since this preview. Showing an updated preview.');
        setAccepted(new Set());
        setAi(null);
        await runPreview({ suggestions: [] });
      } else setError(err);
    } finally {
      setApplying(false);
    }
  };

  const p = preview?.proposal;
  const titleById = useMemo(() => new Map((p?.changes ?? []).map((c) => [c.taskId, c.title])), [p]);
  const originalTitle = (id) =>
    goal.tasks?.find((t) => t.id === id)?.title ?? titleById.get(id) ?? 'task';

  const footer =
    step === 'configure' ? (
      <>
        <Button variant="ghost" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <Button
          variant="primary"
          onClick={() => runPreview({}, { withAi: form.ai })}
          loading={loading}
        >
          Preview changes <ArrowRight />
        </Button>
      </>
    ) : (
      <>
        <Button variant="ghost" onClick={() => setStep('configure')} disabled={applying}>
          Back
        </Button>
        <Button
          variant="primary"
          onClick={apply}
          loading={applying}
          disabled={loading || !p || p.violations.length > 0 || p.unfinishedTaskCount === 0}
        >
          <CheckCircle2 /> Apply new schedule
        </Button>
      </>
    );

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !applying && onOpenChange(o)}
      title="Review & adapt plan"
      description="GoalForge reschedules unfinished work around your real availability. Completed tasks and their history are never changed."
      size="xl"
      footer={footer}
    >
      {error && (
        <div className="mb-4">
          <ErrorState error={error} />
        </div>
      )}

      {step === 'configure' && (
        <div className="grid gap-5 md:grid-cols-[1fr_260px]">
          <div className="space-y-4">
            <Field
              label="What got in the way?"
              htmlFor="reason"
              optional
              hint="Saved in the adaptation history and used for AI suggestions if you ask for them."
            >
              <Textarea
                id="reason"
                rows={3}
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                placeholder="e.g. Exams this week, I can only do 45 minutes a day until Friday"
                maxLength={1000}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Daily time from now on (min)" htmlFor="dm">
                <Input
                  id="dm"
                  type="number"
                  min={10}
                  max={720}
                  step={5}
                  value={form.dailyMinutes}
                  onChange={(e) => setForm({ ...form, dailyMinutes: e.target.value })}
                />
              </Field>
              <Field label="Deadline" htmlFor="dl">
                <Input
                  id="dl"
                  type="date"
                  value={form.targetDate}
                  onChange={(e) => setForm({ ...form, targetDate: e.target.value })}
                />
              </Field>
            </div>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-surface-2/50 p-3">
              <input
                type="checkbox"
                className="mt-0.5 size-4 accent-[var(--primary)]"
                checked={form.ai}
                onChange={(e) => setForm({ ...form, ai: e.target.checked })}
              />
              <span>
                <span className="flex items-center gap-1.5 text-[13px] font-medium">
                  <Sparkles className="size-3.5 text-primary" /> Ask AI how to simplify unfinished
                  work
                </span>
                <span className="mt-0.5 block text-xs text-muted">
                  Optional. AI can suggest splitting, simplifying or deprioritising tasks. You
                  choose which to accept — it never deletes work or marks anything complete.
                </span>
              </span>
            </label>
          </div>
          <aside className="space-y-3 rounded-xl border border-border bg-surface-2/40 p-4 text-[13px]">
            <p className="flex items-center gap-1.5 font-medium">
              <ShieldCheck className="size-4 text-success" /> How adaptation works
            </p>
            <ol className="list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-muted">
              <li>Collect every unfinished task; completed work stays untouched.</li>
              <li>Keep milestone order and task order.</li>
              <li>Pack work into days from today without exceeding your daily time.</li>
              <li>
                Check the result against your deadline and recommend an extension or more time if it
                doesn’t fit.
              </li>
            </ol>
          </aside>
        </div>
      )}

      {step === 'preview' && !p && <Skeleton className="h-64" />}

      {step === 'preview' && p && (
        <div
          className={cn(
            'space-y-5 transition-opacity',
            loading && 'pointer-events-none opacity-60',
          )}
        >
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ['Tasks rescheduled', p.rescheduledCount],
              ['Were overdue', p.overdueCount],
              ['Completed (kept)', p.completedTaskCount],
              ['Projected finish', formatDate(p.feasibility.projectedEndDate)],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-lg border border-border bg-surface-2/40 px-3 py-2.5"
              >
                <p className="text-[11px] text-subtle">{label}</p>
                <p className="mt-0.5 text-base font-medium tabular">{value ?? '—'}</p>
              </div>
            ))}
          </div>

          {p.feasibility.fits ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-success/25 bg-success-soft px-4 py-3 text-[13px]">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
              <p>
                The remaining plan fits your deadline of {formatDate(p.targetDate)} at{' '}
                {p.dailyMinutes} min/day.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-[13px]">
              <p className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
                <span>
                  {formatMinutes(p.feasibility.requiredMinutes)} of work left, but only{' '}
                  {formatMinutes(p.feasibility.availableMinutes)} available before{' '}
                  {formatDate(p.targetDate)}. It realistically needs until{' '}
                  <strong className="font-medium">
                    {formatDate(p.feasibility.projectedEndDate)}
                  </strong>
                  .
                </span>
              </p>
              <div className="mt-3 flex flex-wrap gap-2 pl-6.5">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => runPreview({ targetDate: p.feasibility.recommendedTargetDate })}
                >
                  <CalendarClock /> Extend deadline to{' '}
                  {formatDate(p.feasibility.recommendedTargetDate)}
                </Button>
                {p.feasibility.recommendedDailyMinutes && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      runPreview({ dailyMinutes: p.feasibility.recommendedDailyMinutes })
                    }
                  >
                    Use {p.feasibility.recommendedDailyMinutes} min/day instead
                  </Button>
                )}
                {!ai && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => runPreview({}, { withAi: true })}
                  >
                    <Sparkles /> Ask AI to simplify
                  </Button>
                )}
              </div>
              {p.deferCandidates.length > 0 && (
                <p className="mt-3 pl-6.5 text-xs text-muted">
                  Or consider dropping low-priority work yourself:{' '}
                  {p.deferCandidates
                    .map((d) => `“${d.title}” (${formatMinutes(d.minutes)})`)
                    .join(', ')}
                  .
                </p>
              )}
            </div>
          )}

          <div>
            <h3 className="mb-2 text-xs font-medium text-muted">Why this changes</h3>
            <ul className="space-y-1 text-[13px]">
              {p.explanation.map((e) => (
                <li key={e} className="flex gap-2 text-fg">
                  <span className="mt-2 size-1 shrink-0 rounded-full bg-subtle" aria-hidden />
                  {e}
                </li>
              ))}
            </ul>
          </div>

          {ai && (
            <div className="rounded-xl border border-border">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
                <h3 className="flex items-center gap-1.5 text-[13px] font-medium">
                  <Lightbulb className="size-4 text-primary" /> Suggested changes
                </h3>
                <AiSourceBadge source={ai.source} model={ai.model} />
              </div>
              {ai.suggestions.length ? (
                <ul className="divide-y divide-border">
                  {ai.suggestions.map((s) => (
                    <li key={s.taskId} className="flex items-start gap-3 px-4 py-3">
                      <div className="pt-0.5">
                        <TaskCheck
                          size="sm"
                          checked={accepted.has(s.taskId)}
                          label={`Accept suggestion for ${originalTitle(s.taskId)}`}
                          onChange={() => toggleSuggestion(s)}
                        />
                      </div>
                      <div className="min-w-0 text-[13px]">
                        <p>
                          <Badge tone="outline" className="mr-1.5">
                            {SUGGESTION_LABEL[s.type]}
                          </Badge>
                          {suggestionDetail(s, originalTitle(s.taskId))}
                        </p>
                        {s.rationale && <p className="mt-1 text-xs text-muted">{s.rationale}</p>}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-4 py-3 text-[13px] text-muted">
                  {ai.note || 'No suggestions — the schedule above is already realistic.'}
                </p>
              )}
              {ai.suggestions.length > 0 && (
                <p className="border-t border-border px-4 py-2 text-xs text-subtle">
                  {ai.note} Tick a suggestion to include it — the schedule updates instantly.
                </p>
              )}
            </div>
          )}

          <div className="rounded-xl border border-border">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h3 className="text-[13px] font-medium">Previous vs proposed schedule</h3>
              {loading && <RefreshCw className="size-3.5 animate-spin text-subtle" />}
            </div>
            <div className="scrollbar-thin max-h-80 overflow-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="sticky top-0 bg-surface text-xs text-subtle">
                  <tr>
                    <th className="px-4 py-2 font-medium">Task</th>
                    <th className="hidden px-2 py-2 font-medium sm:table-cell">Milestone</th>
                    <th className="px-2 py-2 font-medium">Previous</th>
                    <th className="px-4 py-2 font-medium">Proposed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {p.changes.map((c) => {
                    const moved = c.isNew || c.previousDate !== c.proposedDate;
                    return (
                      <tr key={c.taskId} className={cn(!moved && 'text-subtle')}>
                        <td className="max-w-64 px-4 py-2">
                          <span className="block truncate">{c.title}</span>
                          {(c.isNew ||
                            (c.previousMinutes && c.previousMinutes !== c.proposedMinutes)) && (
                            <span className="text-xs text-primary">
                              {c.isNew
                                ? 'New (from split)'
                                : `${formatMinutes(c.previousMinutes)} → ${formatMinutes(c.proposedMinutes)}`}
                            </span>
                          )}
                        </td>
                        <td className="hidden max-w-40 truncate px-2 py-2 text-xs text-muted sm:table-cell">
                          {c.milestoneTitle}
                        </td>
                        <td className={cn('px-2 py-2 tabular', c.wasOverdue && 'text-danger')}>
                          {c.previousDate ? formatDate(c.previousDate) : '—'}
                        </td>
                        <td className={cn('px-4 py-2 tabular', moved && 'font-medium text-fg')}>
                          {formatDate(c.proposedDate)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {!p.changes.length && (
                <p className="px-4 py-6 text-center text-[13px] text-muted">
                  No unfinished tasks to reschedule.
                </p>
              )}
            </div>
          </div>
          {p.violations.length > 0 && (
            <ErrorState error={{ message: `Schedule failed validation: ${p.violations[0]}` }} />
          )}
        </div>
      )}
    </Dialog>
  );
}

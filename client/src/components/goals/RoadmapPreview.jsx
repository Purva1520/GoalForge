import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Info,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from 'lucide-react';
import { Button } from '../ui/button.jsx';
import { Input, Select, Textarea } from '../ui/input.jsx';
import { Badge } from '../ui/badge.jsx';
import { AiSourceBadge } from './AiSourceBadge.jsx';
import { packRoadmap } from '../../utils/schedule.js';
import { formatDate, formatMinutes, pluralize } from '../../utils/format.js';
import { PRIORITY } from '../../utils/constants.js';
import { cn } from '../../utils/cn.js';

const blankTask = () => ({
  title: '',
  description: '',
  completionCriteria: '',
  estimatedMinutes: 30,
  priority: 'medium',
});

/**
 * Editable preview of an AI roadmap. Dates are recalculated live with the same packing
 * rule as the server; the server recalculates again when the roadmap is saved.
 */
export function RoadmapPreview({
  preview,
  goalInput,
  onChange,
  onBack,
  onRegenerate,
  onSave,
  saving,
  regenerating,
}) {
  const [hint, setHint] = useState('');
  const [showRegen, setShowRegen] = useState(false);
  const { milestones, endDate } = useMemo(
    () =>
      packRoadmap(preview.milestones, {
        startDate: preview.startDate,
        dailyMinutes: goalInput.dailyAvailableMinutes,
      }),
    [preview.milestones, preview.startDate, goalInput.dailyAvailableMinutes],
  );
  const allTasks = milestones.flatMap((m) => m.tasks);
  const totalMinutes = allTasks.reduce((s, t) => s + (Number(t.estimatedMinutes) || 0), 0);
  const fits = endDate <= goalInput.targetDate;
  const invalid = milestones.some(
    (m) =>
      !m.title.trim() ||
      !m.tasks.length ||
      m.tasks.some((t) => !t.title.trim() || !(t.estimatedMinutes >= 5)),
  );

  const update = (fn) =>
    onChange({ ...preview, milestones: fn(structuredClone(preview.milestones)) });
  const setMilestone = (mi, patch) => update((ms) => ((ms[mi] = { ...ms[mi], ...patch }), ms));
  const setTask = (mi, ti, patch) =>
    update((ms) => ((ms[mi].tasks[ti] = { ...ms[mi].tasks[ti], ...patch }), ms));
  const removeTask = (mi, ti) => update((ms) => (ms[mi].tasks.splice(ti, 1), ms));
  const addTask = (mi) => update((ms) => (ms[mi].tasks.push(blankTask()), ms));
  const removeMilestone = (mi) => update((ms) => (ms.splice(mi, 1), ms));
  const addMilestone = () =>
    update((ms) => [...ms, { title: 'New milestone', description: '', tasks: [blankTask()] }]);

  return (
    <div className="animate-fade-in space-y-5">
      <div className="rounded-xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center gap-2">
          <AiSourceBadge source={preview.source} model={preview.model} />
          <Badge tone="outline">Preview — not saved yet</Badge>
        </div>
        <label className="mt-4 block text-xs font-medium text-muted" htmlFor="summary">
          Summary
        </label>
        <Textarea
          id="summary"
          rows={2}
          className="mt-1.5"
          value={preview.summary}
          onChange={(e) => onChange({ ...preview, summary: e.target.value })}
        />
        <label className="mt-3 block text-xs font-medium text-muted" htmlFor="strategy">
          Recommended strategy
        </label>
        <Textarea
          id="strategy"
          rows={3}
          className="mt-1.5"
          value={preview.strategy}
          onChange={(e) => onChange({ ...preview, strategy: e.target.value })}
        />

        <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 text-xs sm:grid-cols-4">
          <div>
            <dt className="text-subtle">Milestones</dt>
            <dd className="mt-0.5 text-sm font-medium tabular">{milestones.length}</dd>
          </div>
          <div>
            <dt className="text-subtle">Tasks</dt>
            <dd className="mt-0.5 text-sm font-medium tabular">{allTasks.length}</dd>
          </div>
          <div>
            <dt className="text-subtle">Estimated effort</dt>
            <dd className="mt-0.5 text-sm font-medium tabular">{formatMinutes(totalMinutes)}</dd>
          </div>
          <div>
            <dt className="text-subtle">Projected finish</dt>
            <dd
              className={cn(
                'mt-0.5 text-sm font-medium tabular',
                fits ? 'text-success' : 'text-warning',
              )}
            >
              {formatDate(endDate)}
            </dd>
          </div>
        </dl>
      </div>

      {fits ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-success/25 bg-success-soft px-4 py-3 text-[13px] text-fg">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
          <p>
            Fits your deadline of{' '}
            <strong className="font-medium">{formatDate(goalInput.targetDate)}</strong> at{' '}
            {goalInput.dailyAvailableMinutes} min/day — no day is scheduled beyond your daily time.
          </p>
        </div>
      ) : (
        <div className="flex items-start gap-2.5 rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-[13px] text-fg">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
          <p>
            At {goalInput.dailyAvailableMinutes} min/day this plan runs until{' '}
            <strong className="font-medium">{formatDate(endDate)}</strong>, after your deadline of{' '}
            {formatDate(goalInput.targetDate)}. Trim or shorten tasks below, go back and add more
            daily time, or save it and adapt later.
          </p>
        </div>
      )}
      {preview.warnings?.length > 0 && (
        <div className="flex items-start gap-2.5 rounded-xl border border-border bg-surface px-4 py-3 text-[13px] text-muted">
          <Info className="mt-0.5 size-4 shrink-0 text-subtle" />
          <p>{preview.warnings.join(' ')}</p>
        </div>
      )}

      <ol className="space-y-4">
        {milestones.map((m, mi) => (
          <li key={mi} className="rounded-xl border border-border bg-surface">
            <div className="flex items-start gap-3 border-b border-border p-4">
              <span className="mt-1.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-primary tabular">
                {mi + 1}
              </span>
              <div className="min-w-0 flex-1 space-y-2">
                <Input
                  aria-label={`Milestone ${mi + 1} title`}
                  value={preview.milestones[mi].title}
                  onChange={(e) => setMilestone(mi, { title: e.target.value })}
                  className="h-8 border-transparent bg-transparent px-1.5 font-medium hover:border-border"
                />
                <Input
                  aria-label={`Milestone ${mi + 1} description`}
                  value={preview.milestones[mi].description}
                  onChange={(e) => setMilestone(mi, { description: e.target.value })}
                  placeholder="Description"
                  className="h-7 border-transparent bg-transparent px-1.5 text-[13px] text-muted hover:border-border"
                />
              </div>
              <div className="flex shrink-0 items-center gap-2 pt-1">
                <span className="hidden text-xs text-subtle sm:inline">
                  {pluralize(m.tasks.length, 'task')} · until {formatDate(m.targetDate)}
                </span>
                {milestones.length > 1 && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => removeMilestone(mi)}
                    aria-label={`Remove milestone ${mi + 1}`}
                  >
                    <Trash2 />
                  </Button>
                )}
              </div>
            </div>
            <ul className="divide-y divide-border">
              {m.tasks.map((t, ti) => (
                <li
                  key={ti}
                  className="grid gap-2 px-4 py-2.5 sm:grid-cols-[1fr_auto_auto_auto_auto] sm:items-center"
                >
                  <div className="min-w-0">
                    <Input
                      aria-label="Task title"
                      value={preview.milestones[mi].tasks[ti].title}
                      onChange={(e) => setTask(mi, ti, { title: e.target.value })}
                      placeholder="Task title"
                      aria-invalid={!t.title.trim()}
                      className="h-8 border-transparent bg-transparent px-1.5 hover:border-border"
                    />
                    {t.completionCriteria && (
                      <p className="truncate px-1.5 text-xs text-subtle">
                        Done when: {t.completionCriteria}
                      </p>
                    )}
                  </div>
                  <span className="text-xs text-subtle tabular sm:w-16 sm:text-right">
                    {formatDate(t.scheduledDate)}
                  </span>
                  <div className="flex items-center gap-1">
                    <Input
                      type="number"
                      aria-label="Estimated minutes"
                      min={5}
                      max={600}
                      step={5}
                      value={preview.milestones[mi].tasks[ti].estimatedMinutes}
                      onChange={(e) =>
                        setTask(mi, ti, { estimatedMinutes: Number(e.target.value) })
                      }
                      className="h-8 w-20 tabular"
                    />
                    <span className="text-xs text-subtle">min</span>
                  </div>
                  <Select
                    aria-label="Priority"
                    value={t.priority}
                    onChange={(e) => setTask(mi, ti, { priority: e.target.value })}
                    className={cn('h-8 w-28 text-[13px]', PRIORITY[t.priority]?.className)}
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </Select>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => removeTask(mi, ti)}
                    disabled={m.tasks.length === 1}
                    aria-label="Remove task"
                  >
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
            <div className="px-4 py-2">
              <Button variant="ghost" size="sm" onClick={() => addTask(mi)}>
                <Plus /> Add task
              </Button>
            </div>
          </li>
        ))}
      </ol>
      <Button variant="outline" size="sm" onClick={addMilestone} disabled={milestones.length >= 10}>
        <Plus /> Add milestone
      </Button>

      {showRegen && (
        <div className="animate-fade-in rounded-xl border border-border bg-surface p-4">
          <label htmlFor="hint" className="text-[13px] font-medium">
            What should change?
          </label>
          <Textarea
            id="hint"
            rows={2}
            className="mt-1.5"
            placeholder="e.g. More hands-on practice, fewer theory tasks"
            value={hint}
            onChange={(e) => setHint(e.target.value)}
            maxLength={500}
          />
          <div className="mt-3 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setShowRegen(false)}>
              Cancel
            </Button>
            <Button variant="secondary" onClick={() => onRegenerate(hint)} loading={regenerating}>
              <RefreshCw /> Regenerate
            </Button>
          </div>
        </div>
      )}

      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t border-border bg-bg/90 px-4 py-3 backdrop-blur md:-mx-8 md:px-8">
        <Button variant="ghost" onClick={onBack} disabled={saving}>
          <ArrowLeft /> Edit goal details
        </Button>
        <div className="flex gap-2">
          {!showRegen && (
            <Button
              variant="secondary"
              onClick={() => setShowRegen(true)}
              disabled={saving || regenerating}
            >
              <RefreshCw /> Regenerate
            </Button>
          )}
          <Button
            variant="primary"
            onClick={onSave}
            loading={saving}
            disabled={invalid || regenerating}
          >
            <Save /> Save roadmap
          </Button>
        </div>
      </div>
      {invalid && (
        <p className="text-right text-xs text-danger">
          Every milestone and task needs a title, and estimates must be at least 5 minutes.
        </p>
      )}
    </div>
  );
}

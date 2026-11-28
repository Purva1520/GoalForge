import { useState } from 'react';
import { Check, ChevronDown, Pencil, Plus } from 'lucide-react';
import { Badge } from '../ui/badge.jsx';
import { Button } from '../ui/button.jsx';
import { Input } from '../ui/input.jsx';
import { ProgressRing } from '../ui/progress.jsx';
import { TaskRow } from '../tasks/TaskRow.jsx';
import { formatDate, formatMinutes, pluralize } from '../../utils/format.js';
import { cn } from '../../utils/cn.js';

const STATUS = {
  completed: { label: 'Completed', tone: 'success' },
  in_progress: { label: 'In progress', tone: 'primary' },
  not_started: { label: 'Not started', tone: 'muted' },
};

function Node({ milestone, index, current }) {
  if (milestone.status === 'completed') {
    return (
      <span className="relative z-10 flex size-7 items-center justify-center rounded-full bg-success text-white ring-4 ring-bg">
        <Check className="size-4" strokeWidth={3} />
      </span>
    );
  }
  return (
    <span className="relative z-10 flex size-7 items-center justify-center rounded-full bg-bg ring-4 ring-bg">
      <ProgressRing
        value={milestone.percent}
        size={28}
        stroke={2.5}
        tone={current ? 'primary' : 'primary'}
        className="absolute inset-0"
      />
      <span
        className={cn(
          'text-[11px] font-semibold tabular',
          current ? 'text-primary' : 'text-subtle',
        )}
      >
        {index + 1}
      </span>
    </span>
  );
}

function MilestoneTitle({ milestone, onRename, editable }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(milestone.title);
  if (editing) {
    const save = async () => {
      setEditing(false);
      if (value.trim() && value.trim() !== milestone.title)
        await onRename(milestone.id, value.trim());
      else setValue(milestone.title);
    };
    return (
      <Input
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === 'Enter') save();
          if (e.key === 'Escape') {
            setValue(milestone.title);
            setEditing(false);
          }
        }}
        onClick={(e) => e.stopPropagation()}
        className="h-7 max-w-md"
        aria-label="Milestone title"
        maxLength={140}
      />
    );
  }
  return (
    <span className="group/title flex min-w-0 items-center gap-1.5">
      <span className="truncate text-sm font-medium text-fg">{milestone.title}</span>
      {editable && (
        <span
          role="button"
          tabIndex={0}
          aria-label="Rename milestone"
          onClick={(e) => {
            e.stopPropagation();
            setEditing(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.stopPropagation();
              setEditing(true);
            }
          }}
          className="rounded p-0.5 text-subtle opacity-0 transition-opacity group-hover/title:opacity-100 hover:text-fg focus-visible:opacity-100"
        >
          <Pencil className="size-3" />
        </span>
      )}
    </span>
  );
}

/** Vertical, CSS-only milestone timeline with collapsible task lists. */
export function MilestoneTimeline({ goal, tasks, today, actions, onRenameMilestone, readOnly }) {
  const [expanded, setExpanded] = useState(
    () => new Set([goal.currentMilestoneId ?? goal.milestones[0]?.id]),
  );
  const toggle = (id) =>
    setExpanded((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const allOpen = goal.milestones.every((m) => expanded.has(m.id));

  return (
    <section aria-label="Roadmap" className="min-w-0">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-medium">Roadmap</h2>
        <Button
          variant="ghost"
          size="sm"
          onClick={() =>
            setExpanded(allOpen ? new Set() : new Set(goal.milestones.map((m) => m.id)))
          }
        >
          {allOpen ? 'Collapse all' : 'Expand all'}
        </Button>
      </div>
      <ol className="relative">
        {goal.milestones.map((m, i) => {
          const open = expanded.has(m.id);
          const list = tasks.filter((t) => t.milestoneId === m.id);
          const current = m.id === goal.currentMilestoneId;
          const status = STATUS[m.status];
          const isLast = i === goal.milestones.length - 1;
          return (
            <li key={m.id} className="relative pb-4 pl-11 last:pb-0">
              {!isLast && (
                <span
                  className={cn(
                    'absolute top-7 bottom-0 left-[13px] w-0.5',
                    m.status === 'completed' ? 'bg-success/50' : 'bg-border',
                  )}
                  aria-hidden
                />
              )}
              <span className="absolute top-2.5 left-0">
                <Node milestone={m} index={i} current={current} />
              </span>
              <div
                className={cn(
                  'rounded-xl border bg-surface transition-colors',
                  current ? 'border-primary/40' : 'border-border',
                )}
              >
                <button
                  type="button"
                  onClick={() => toggle(m.id)}
                  aria-expanded={open}
                  className="flex w-full items-start gap-3 rounded-xl px-4 py-3 text-left hover:bg-surface-2/40"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <MilestoneTitle
                        milestone={m}
                        onRename={onRenameMilestone}
                        editable={!readOnly}
                      />
                      <Badge tone={status.tone}>{status.label}</Badge>
                      {current && m.status !== 'completed' && <Badge tone="primary">Current</Badge>}
                      {m.isOverdue && <Badge tone="danger">Past target date</Badge>}
                    </div>
                    {m.description && (
                      <p className="mt-1 line-clamp-2 text-[13px] text-muted">{m.description}</p>
                    )}
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-subtle tabular">
                      <span>
                        {m.completed}/{m.total} tasks · {m.percent}%
                      </span>
                      <span>Target {formatDate(m.targetDate)}</span>
                      {m.remainingMinutes > 0 && (
                        <span>{formatMinutes(m.remainingMinutes)} left</span>
                      )}
                    </div>
                  </div>
                  <ChevronDown
                    className={cn(
                      'mt-1 size-4 shrink-0 text-subtle transition-transform',
                      open && 'rotate-180',
                    )}
                    aria-hidden
                  />
                </button>
                {open && (
                  <div className="animate-fade-in border-t border-border">
                    {list.length ? (
                      <div className="divide-y divide-border">
                        {list.map((t) => (
                          <TaskRow
                            key={t.id}
                            task={t}
                            today={today}
                            readOnly={readOnly}
                            onUpdate={actions.update}
                            onEdit={actions.openEdit}
                            onDelete={actions.requestDelete}
                            onBreakdown={actions.openBreakdown}
                          />
                        ))}
                      </div>
                    ) : (
                      <p className="px-4 py-4 text-[13px] text-muted">
                        No tasks in this milestone yet.
                      </p>
                    )}
                    {!readOnly && (
                      <div className="border-t border-border px-3 py-1.5">
                        <Button variant="ghost" size="sm" onClick={() => actions.openCreate(m.id)}>
                          <Plus /> Add task
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
              <span className="sr-only">{pluralize(list.length, 'task')}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

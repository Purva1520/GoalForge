import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronRight,
  CircleDashed,
  Clock,
  ListChecks,
  Lock,
  MoreHorizontal,
  Pencil,
  PlayCircle,
  RotateCcw,
  Split,
  Trash2,
} from 'lucide-react';
import { Badge } from '../ui/badge.jsx';
import { TaskCheck } from '../ui/misc.jsx';
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownSeparator,
  DropdownTrigger,
} from '../ui/dropdown.jsx';
import { Tooltip } from '../ui/tooltip.jsx';
import { PRIORITY } from '../../utils/constants.js';
import { formatMinutes, relativeDay } from '../../utils/format.js';
import { cn } from '../../utils/cn.js';
import { toChecklistPayload } from '../../utils/tasks.js';

const toneClass = {
  danger: 'text-danger',
  primary: 'text-primary',
  default: 'text-muted',
  muted: 'text-subtle',
};

export function TaskRow({
  task,
  today,
  onUpdate,
  onEdit,
  onDelete,
  onBreakdown,
  showGoal = false,
  readOnly = false,
  highlight,
}) {
  const [open, setOpen] = useState(false);
  const done = task.status === 'completed';
  const day = relativeDay(task.scheduledDate, today);
  const checklistDone = task.checklist.filter((c) => c.done).length;
  const hasDetails = task.description || task.completionCriteria || task.checklist.length > 0;
  const p = PRIORITY[task.priority];

  const toggleChecklist = (id) =>
    onUpdate?.(task, {
      checklist: toChecklistPayload(
        task.checklist.map((c) => (c.id === id ? { ...c, done: !c.done } : c)),
      ),
    });

  return (
    <div className={cn('group', highlight && 'bg-primary-soft/40')}>
      <div className="flex items-start gap-3 px-4 py-2.5">
        <div className="pt-0.5">
          <TaskCheck
            checked={done}
            disabled={readOnly}
            label={done ? `Reopen “${task.title}”` : `Complete “${task.title}”`}
            onChange={(c) => onUpdate?.(task, { status: c ? 'completed' : 'pending' })}
          />
        </div>
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => hasDetails && setOpen((o) => !o)}
            className={cn(
              'flex w-full min-w-0 items-center gap-1.5 text-left',
              !hasDetails && 'cursor-default',
            )}
            aria-expanded={hasDetails ? open : undefined}
          >
            <span
              className={cn(
                'truncate text-[13px] font-medium',
                done ? 'text-subtle line-through decoration-subtle/60' : 'text-fg',
              )}
            >
              {task.title}
            </span>
            {hasDetails && (
              <ChevronRight
                className={cn(
                  'size-3.5 shrink-0 text-subtle transition-transform',
                  open && 'rotate-90',
                )}
                aria-hidden
              />
            )}
          </button>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-subtle">
            {showGoal && task.goalTitle && (
              <Link to={`/goals/${task.goalId}`} className="max-w-56 truncate hover:text-fg">
                {task.goalTitle}
              </Link>
            )}
            {!done && <span className={cn('tabular', toneClass[day.tone])}>{day.label}</span>}
            <span className="inline-flex items-center gap-1 tabular">
              <Clock className="size-3" aria-hidden />
              {formatMinutes(task.estimatedMinutes)}
            </span>
            {!done && (
              <span className="inline-flex items-center gap-1">
                <span className={cn('size-1.5 rounded-full', p.dot)} aria-hidden />
                {p.label}
              </span>
            )}
            {task.checklist.length > 0 && (
              <span className="inline-flex items-center gap-1 tabular">
                <ListChecks className="size-3" aria-hidden />
                {checklistDone}/{task.checklist.length}
              </span>
            )}
            {task.status === 'in_progress' && (
              <Badge tone="primary">
                <CircleDashed /> In progress
              </Badge>
            )}
            {task.blocked && (
              <Tooltip
                content={`Finish “${task.blockedBy}” first — this task belongs to a later milestone.`}
              >
                <Badge tone="muted" tabIndex={0}>
                  <Lock /> Blocked
                </Badge>
              </Tooltip>
            )}
            {task.reasons?.length > 0 && !done && (
              <span className="text-subtle">{task.reasons.slice(0, 2).join(' · ')}</span>
            )}
          </div>
        </div>
        {!readOnly && (
          <Dropdown>
            <DropdownTrigger asChild>
              <button
                className="rounded-md p-1 text-subtle opacity-70 transition-opacity hover:bg-surface-2 hover:text-fg group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100"
                aria-label={`Actions for “${task.title}”`}
              >
                <MoreHorizontal className="size-4" />
              </button>
            </DropdownTrigger>
            <DropdownContent>
              {task.status === 'pending' && (
                <DropdownItem
                  icon={PlayCircle}
                  onSelect={() => onUpdate?.(task, { status: 'in_progress' })}
                >
                  Start task
                </DropdownItem>
              )}
              {task.status === 'in_progress' && (
                <DropdownItem
                  icon={RotateCcw}
                  onSelect={() => onUpdate?.(task, { status: 'pending' })}
                >
                  Mark as pending
                </DropdownItem>
              )}
              {done && (
                <DropdownItem
                  icon={RotateCcw}
                  onSelect={() => onUpdate?.(task, { status: 'pending' })}
                >
                  Reopen task
                </DropdownItem>
              )}
              {onEdit && (
                <DropdownItem icon={Pencil} onSelect={() => onEdit(task)}>
                  Edit task
                </DropdownItem>
              )}
              {onBreakdown && !done && (
                <DropdownItem icon={Split} onSelect={() => onBreakdown(task)}>
                  Break it down
                </DropdownItem>
              )}
              {onDelete && (
                <>
                  <DropdownSeparator />
                  <DropdownItem icon={Trash2} danger onSelect={() => onDelete(task)}>
                    Delete task
                  </DropdownItem>
                </>
              )}
            </DropdownContent>
          </Dropdown>
        )}
      </div>

      {open && hasDetails && (
        <div className="animate-fade-in space-y-3 pr-4 pb-3 pl-11 text-[13px]">
          {task.description && <p className="leading-relaxed text-muted">{task.description}</p>}
          {task.completionCriteria && (
            <p className="text-muted">
              <span className="font-medium text-fg">Done when:</span> {task.completionCriteria}
            </p>
          )}
          {task.checklist.length > 0 && (
            <ul className="space-y-1.5" aria-label="Checklist">
              {task.checklist.map((c) => (
                <li key={c.id} className="flex items-center gap-2">
                  <TaskCheck
                    size="sm"
                    checked={c.done}
                    disabled={readOnly}
                    label={c.title}
                    onChange={() => toggleChecklist(c.id)}
                  />
                  <span
                    className={cn('text-[13px]', c.done ? 'text-subtle line-through' : 'text-fg')}
                  >
                    {c.title}
                  </span>
                  <span className="text-xs text-subtle tabular">
                    {formatMinutes(c.estimatedMinutes)}
                  </span>
                </li>
              ))}
              {checklistDone === task.checklist.length && !done && (
                <li className="pt-1 text-xs text-subtle">
                  All steps ticked — mark the task complete when you’re satisfied it meets its
                  criteria.
                </li>
              )}
            </ul>
          )}
          {onBreakdown && !done && !task.checklist.length && (
            <button
              onClick={() => onBreakdown(task)}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <Split className="size-3" /> Feels too big? Break it down
            </button>
          )}
        </div>
      )}
    </div>
  );
}

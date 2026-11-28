import { useEffect, useState } from 'react';
import { Split } from 'lucide-react';
import { api } from '../../services/api.js';
import { Dialog } from '../ui/dialog.jsx';
import { Button } from '../ui/button.jsx';
import { Input } from '../ui/input.jsx';
import { ErrorState, TaskCheck } from '../ui/misc.jsx';
import { Skeleton } from '../ui/skeleton.jsx';
import { AiSourceBadge } from '../goals/AiSourceBadge.jsx';
import { formatMinutes } from '../../utils/format.js';

/**
 * AI task breakdown: preview 2–5 steps, let the user pick/edit them, then store the
 * accepted steps as a checklist on the parent task. Nothing is saved on reject.
 */
export function BreakdownDialog({ task, onOpenChange, onAccept }) {
  const open = true;
  const [state, setState] = useState({ loading: true, error: null, data: null });
  const [steps, setSteps] = useState([]);
  const [saving, setSaving] = useState(false);

  const fetchSteps = (isCurrent = () => true) =>
    api.tasks.breakdown(task.id).then(
      (data) => {
        if (!isCurrent()) return;
        setState({ loading: false, error: null, data });
        setSteps(data.steps.map((s) => ({ ...s, include: true })));
      },
      (error) => isCurrent() && setState({ loading: false, error, data: null }),
    );

  const retry = () => {
    setState({ loading: true, error: null, data: null });
    fetchSteps();
  };

  useEffect(() => {
    let current = true;
    fetchSteps(() => current);
    return () => {
      current = false;
    };
    // The dialog is keyed by task id, so this runs once per task.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const chosen = steps.filter((s) => s.include && s.title.trim());
  const accept = async () => {
    setSaving(true);
    try {
      await onAccept(
        task,
        chosen.map(({ title, estimatedMinutes }) => ({
          title: title.trim(),
          estimatedMinutes,
          done: false,
        })),
      );
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Break it down"
      description={
        task ? `Smaller steps for “${task.title}”. They become a checklist inside this task.` : ''
      }
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={saving}>
            Reject
          </Button>
          <Button
            variant="primary"
            onClick={accept}
            loading={saving}
            disabled={!chosen.length || state.loading}
          >
            Add {chosen.length || ''} step{chosen.length === 1 ? '' : 's'} to checklist
          </Button>
        </>
      }
    >
      {state.loading && (
        <div className="space-y-2" role="status" aria-label="Generating steps">
          <p className="mb-3 flex items-center gap-2 text-[13px] text-muted">
            <Split className="size-4 animate-pulse text-primary" /> Splitting the task into steps…
          </p>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-9" />
          ))}
        </div>
      )}
      {state.error && <ErrorState error={state.error} onRetry={retry} />}
      {state.data && (
        <div className="space-y-3">
          <AiSourceBadge source={state.data.source} model={state.data.model} />
          <ul className="space-y-2">
            {steps.map((s, i) => (
              <li key={i} className="flex items-center gap-2.5">
                <TaskCheck
                  size="sm"
                  checked={s.include}
                  label={`Include step ${i + 1}`}
                  onChange={(c) =>
                    setSteps((all) => all.map((x, j) => (j === i ? { ...x, include: c } : x)))
                  }
                />
                <Input
                  value={s.title}
                  aria-label={`Step ${i + 1}`}
                  onChange={(e) =>
                    setSteps((all) =>
                      all.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)),
                    )
                  }
                  className="h-8 flex-1"
                />
                <span className="w-12 text-right text-xs text-subtle tabular">
                  {formatMinutes(s.estimatedMinutes)}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-subtle">
            Checklist steps don’t count as separate roadmap tasks — you still complete “
            {task?.title}” yourself.
            {task?.checklist?.length ? ' New steps are added after the existing checklist.' : ''}
          </p>
        </div>
      )}
    </Dialog>
  );
}

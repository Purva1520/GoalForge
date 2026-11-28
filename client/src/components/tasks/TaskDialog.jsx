import { useState } from 'react';
import { Dialog } from '../ui/dialog.jsx';
import { Button } from '../ui/button.jsx';
import { Field, Input, Select, Textarea } from '../ui/input.jsx';

/** Create or edit a task. `milestones` enables choosing the milestone. */
export function TaskDialog({ open, onOpenChange, task, milestones, defaultMilestoneId, onSubmit }) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={task ? 'Edit task' : 'Add task'}
      description={
        task
          ? 'Changes are saved to your roadmap.'
          : 'New tasks are scheduled after the milestone’s current work unless you pick a date.'
      }
    >
      {open && (
        <TaskForm
          key={task?.id ?? 'new'}
          task={task}
          milestones={milestones}
          defaultMilestoneId={defaultMilestoneId}
          onCancel={() => onOpenChange(false)}
          onSubmit={onSubmit}
        />
      )}
    </Dialog>
  );
}

function TaskForm({ task, milestones, defaultMilestoneId, onSubmit, onCancel }) {
  const [v, setV] = useState({
    title: task?.title ?? '',
    description: task?.description ?? '',
    completionCriteria: task?.completionCriteria ?? '',
    estimatedMinutes: task?.estimatedMinutes ?? 30,
    priority: task?.priority ?? 'medium',
    scheduledDate: task?.scheduledDate ?? '',
    milestoneId: task?.milestoneId ?? defaultMilestoneId ?? milestones?.[0]?.id,
  });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!v.title.trim()) errs.title = 'Title is required';
    const est = Number(v.estimatedMinutes);
    if (!Number.isInteger(est) || est < 5 || est > 600) errs.estimatedMinutes = '5–600 minutes';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const body = { ...v, estimatedMinutes: est };
      if (!body.scheduledDate) delete body.scheduledDate;
      await onSubmit(body);
    } catch (err) {
      setErrors(err.details && typeof err.details === 'object' ? err.details : { _: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="Title" htmlFor="t-title" error={errors.title}>
        <Input
          id="t-title"
          autoFocus
          value={v.title}
          onChange={set('title')}
          maxLength={200}
          aria-invalid={Boolean(errors.title)}
        />
      </Field>
      <Field label="Description" htmlFor="t-desc" optional>
        <Textarea
          id="t-desc"
          rows={2}
          value={v.description}
          onChange={set('description')}
          maxLength={2000}
        />
      </Field>
      <Field
        label="Completion criteria"
        htmlFor="t-crit"
        optional
        hint="How will you know it’s done?"
      >
        <Input
          id="t-crit"
          value={v.completionCriteria}
          onChange={set('completionCriteria')}
          maxLength={500}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Estimate (min)" htmlFor="t-est" error={errors.estimatedMinutes}>
          <Input
            id="t-est"
            type="number"
            min={5}
            max={600}
            step={5}
            value={v.estimatedMinutes}
            onChange={set('estimatedMinutes')}
          />
        </Field>
        <Field label="Priority" htmlFor="t-pri">
          <Select id="t-pri" value={v.priority} onChange={set('priority')}>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </Select>
        </Field>
        <Field label="Scheduled" htmlFor="t-date" optional={!task}>
          <Input id="t-date" type="date" value={v.scheduledDate} onChange={set('scheduledDate')} />
        </Field>
      </div>
      {milestones?.length > 1 && (
        <Field label="Milestone" htmlFor="t-ms">
          <Select id="t-ms" value={v.milestoneId} onChange={set('milestoneId')}>
            {milestones.map((m, i) => (
              <option key={m.id} value={m.id}>
                {i + 1}. {m.title}
              </option>
            ))}
          </Select>
        </Field>
      )}
      {errors._ && <p className="text-[13px] text-danger">{errors._}</p>}
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={busy}>
          {task ? 'Save changes' : 'Add task'}
        </Button>
      </div>
    </form>
  );
}

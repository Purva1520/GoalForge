import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import { api } from '../../services/api.js';
import { ConfirmDialog } from '../ui/confirm-dialog.jsx';
import { TaskDialog } from './TaskDialog.jsx';
import { BreakdownDialog } from './BreakdownDialog.jsx';
import { toChecklistPayload } from '../../utils/tasks.js';

/**
 * Shared task behaviour for every page that lists tasks: optimistic updates, edit,
 * delete-with-confirmation and AI breakdown. `refresh` re-fetches server-derived data
 * (progress, health, recommendations) after each change.
 */
export function useTaskActions({ refresh, patchLocal, milestones, goalId }) {
  const [editing, setEditing] = useState(null); // task | { new: true, milestoneId }
  const [deleting, setDeleting] = useState(null);
  const [breaking, setBreaking] = useState(null);

  const undo = useCallback(
    async (task, status) => {
      try {
        await api.tasks.update(task.id, { status });
      } catch (err) {
        toast.error(err.message);
      }
      await refresh?.();
    },
    [refresh],
  );

  const update = useCallback(
    async (task, patch) => {
      patchLocal?.(task.id, patch);
      try {
        const res = await api.tasks.update(task.id, patch);
        if (patch.status === 'completed') {
          toast.success(
            res.goalStatus === 'completed'
              ? 'Task done — and that completes the goal!'
              : 'Task completed',
            {
              action: { label: 'Undo', onClick: () => undo(res.task, task.status) },
            },
          );
        }
        await refresh?.();
        return res;
      } catch (err) {
        toast.error(err.message);
        await refresh?.();
        return null;
      }
    },
    [patchLocal, refresh, undo],
  );

  const submitTask = async (body) => {
    if (editing?.new) {
      await api.goals.addTask(goalId, body);
      toast.success('Task added');
    } else {
      await api.tasks.update(editing.id, body);
      toast.success('Task updated');
    }
    setEditing(null);
    await refresh?.();
  };

  const confirmDelete = async () => {
    try {
      await api.tasks.remove(deleting.id);
      toast.success('Task deleted');
      await refresh?.();
    } catch (err) {
      toast.error(err.message);
      throw err;
    }
  };

  const acceptBreakdown = async (task, steps) => {
    try {
      await api.tasks.update(task.id, {
        checklist: [...toChecklistPayload(task.checklist), ...steps].slice(0, 20),
      });
      toast.success(`Added ${steps.length} steps to the checklist`);
      await refresh?.();
    } catch (err) {
      toast.error(err.message);
      throw err;
    }
  };

  const dialogs = (
    <>
      <TaskDialog
        open={Boolean(editing)}
        onOpenChange={(o) => !o && setEditing(null)}
        task={editing?.new ? null : editing}
        milestones={milestones}
        defaultMilestoneId={editing?.milestoneId}
        onSubmit={submitTask}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this task?"
        description={
          deleting
            ? `“${deleting.title}” will be permanently removed from the roadmap. Progress is recalculated.`
            : ''
        }
        confirmLabel="Delete task"
        onConfirm={confirmDelete}
      />
      {breaking && (
        <BreakdownDialog
          key={breaking.id}
          task={breaking}
          onOpenChange={(o) => !o && setBreaking(null)}
          onAccept={acceptBreakdown}
        />
      )}
    </>
  );

  return {
    update,
    openEdit: (task) => setEditing(task),
    openCreate: (milestoneId) => setEditing({ new: true, milestoneId }),
    requestDelete: (task) => setDeleting(task),
    openBreakdown: (task) => setBreaking(task),
    dialogs,
  };
}

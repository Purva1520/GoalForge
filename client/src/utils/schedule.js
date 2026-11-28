import { addDays } from './format.js';

/**
 * Client copy of the server's packing rule, used only to keep dates in the roadmap
 * preview live while the user edits estimates. The server recomputes on save.
 */
export function packRoadmap(milestones, { startDate, dailyMinutes }) {
  let day = startDate;
  let used = 0;
  let endDate = startDate;
  const out = milestones.map((m) => {
    const tasks = m.tasks.map((t) => {
      const mins = Math.max(1, Math.round(Number(t.estimatedMinutes) || 0));
      if (used > 0 && used + mins > dailyMinutes) {
        day = addDays(day, 1);
        used = 0;
      }
      const scheduledDate = day;
      used += mins;
      while (used > dailyMinutes) {
        day = addDays(day, 1);
        used -= dailyMinutes;
      }
      endDate = day;
      return { ...t, scheduledDate };
    });
    return { ...m, tasks, targetDate: tasks.at(-1)?.scheduledDate ?? startDate };
  });
  return { milestones: out, endDate };
}

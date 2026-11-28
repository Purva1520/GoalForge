const sid = (v) => (v == null ? null : String(v._id ?? v));

export function serializeTask(t) {
  return {
    id: sid(t),
    goalId: sid(t.goalId),
    milestoneId: sid(t.milestoneId),
    title: t.title,
    description: t.description ?? '',
    completionCriteria: t.completionCriteria ?? '',
    status: t.status,
    priority: t.priority,
    order: t.order,
    estimatedMinutes: t.estimatedMinutes,
    scheduledDate: t.scheduledDate,
    checklist: (t.checklist ?? []).map((c) => ({
      id: sid(c),
      title: c.title,
      estimatedMinutes: c.estimatedMinutes,
      done: Boolean(c.done),
    })),
    completedAt: t.completedAt ?? null,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  };
}

export function serializeGoalBase(g) {
  return {
    id: sid(g),
    title: g.title,
    description: g.description ?? '',
    category: g.category,
    experienceLevel: g.experienceLevel,
    startDate: g.startDate,
    targetDate: g.targetDate,
    dailyAvailableMinutes: g.dailyAvailableMinutes,
    constraints: g.constraints ?? '',
    summary: g.summary ?? '',
    strategy: g.strategy ?? '',
    status: g.status,
    aiSource: g.aiSource,
    completedAt: g.completedAt ?? null,
    createdAt: g.createdAt,
    updatedAt: g.updatedAt,
  };
}

export { sid };

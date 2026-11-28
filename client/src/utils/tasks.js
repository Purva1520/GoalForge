/** Shape a checklist for the API (server ids are `_id`). */
export const toChecklistPayload = (list) =>
  list.map(({ id, title, estimatedMinutes, done }) => ({
    ...(id ? { _id: id } : {}),
    title,
    estimatedMinutes,
    done,
  }));

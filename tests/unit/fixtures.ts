/** Minimal task records for unit tests. Fields match the domain Task model. */
export function task(partial: Record<string, unknown> = {}) {
  return {
    id: 'task-1',
    title: 'Sample task',
    status: 'todo',
    priority: 'medium',
    projectId: '',
    assigneeUid: '',
    dueDate: '',
    tags: [] as string[],
    notes: '',
    subtasks: [] as { id: string; title: string; done: boolean }[],
    createdAt: 1,
    updatedBy: 'Local Staff',
    recurrence: 'none',
    audience: 'staff',
    createdByUid: '',
    ...partial,
  };
}

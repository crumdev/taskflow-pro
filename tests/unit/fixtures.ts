import type { Task } from '../../src/domain/types';

/** Minimal task records for unit tests. Fields match the domain Task model. */
export function task(partial: Partial<Task> = {}): Task {
  return {
    id: 'task-1',
    title: 'Sample task',
    status: 'todo',
    priority: 'medium',
    projectId: '',
    assigneeUid: '',
    dueDate: '',
    tags: [],
    notes: '',
    subtasks: [],
    createdAt: 1,
    updatedBy: 'Local Staff',
    recurrence: 'none',
    audience: 'staff',
    createdByUid: '',
    ...partial,
  };
}

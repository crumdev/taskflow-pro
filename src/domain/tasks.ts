import type { Task } from './types';

export function subtaskProgress(subtasks: { done: boolean }[]): { done: number; total: number; percent: number } {
  const total = subtasks.length;
  const done = subtasks.filter((subtask) => subtask.done).length;
  return {
    done,
    total,
    percent: total === 0 ? 0 : Math.round((done / total) * 100),
  };
}

/** Point tasks at No Department (`projectId: ''`) when their department is removed. */
export function detachDepartment<T extends Pick<Task, 'projectId'>>(tasks: T[], projectId: string): T[] {
  return tasks.map((task) => (task.projectId === projectId ? { ...task, projectId: '' } : task));
}

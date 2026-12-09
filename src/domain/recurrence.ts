import { addDaysISO, addMonthsISO } from './dates';
import type { Recurrence, Task } from './types';

export function nextDueDate(dueDate: string, recurrence: Exclude<Recurrence, 'none'>, todayISO: string): string {
  const base = /^\d{4}-\d{2}-\d{2}$/.test(dueDate) ? dueDate : todayISO;
  if (recurrence === 'weekly') return addDaysISO(base, 7);
  if (recurrence === 'monthly') return addMonthsISO(base, 1);
  return addMonthsISO(base, 3);
}

/** Build the next open copy of a repeating task. Returns null when recurrence is none. */
export function spawnNextOccurrence<T extends Task>(task: T, todayISO: string, newId: string, nowMs = Date.now()): T | null {
  if (task.recurrence === 'none') return null;
  return {
    ...task,
    id: newId,
    status: 'todo',
    dueDate: nextDueDate(task.dueDate, task.recurrence, todayISO),
    subtasks: task.subtasks.map((subtask) => ({ ...subtask, done: false })),
    tags: [...task.tags],
    createdAt: nowMs,
  };
}

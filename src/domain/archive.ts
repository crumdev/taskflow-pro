import { canArchiveTask, canDeleteTask, canRestoreTask } from './roles';
import type { Role, Task } from './types';

export function isArchived(task: Pick<Task, 'archived'>): boolean {
  return task.archived === true;
}

export function doneTasksForBulkArchive(tasks: Task[]): Task[] {
  return tasks.filter((task) => task.status === 'done' && !isArchived(task));
}

export function archiveTask(input: {
  task: Task;
  role: Role;
  actorUid: string;
  nowMs: number;
}): { ok: true; task: Task } | { ok: false; message: string } {
  if (!canArchiveTask(input.role)) {
    return { ok: false, message: 'Only staff can archive a task.' };
  }
  return {
    ok: true,
    task: {
      ...input.task,
      archived: true,
      archivedAt: input.nowMs,
      archivedBy: input.actorUid,
    },
  };
}

export function restoreTask(input: {
  task: Task;
  role: Role;
}): { ok: true; task: Task } | { ok: false; message: string } {
  if (!canRestoreTask(input.role)) {
    return { ok: false, message: 'Only staff can restore a task.' };
  }
  const next = { ...input.task, archived: false };
  delete next.archivedAt;
  delete next.archivedBy;
  return { ok: true, task: next };
}

export function permanentlyDeleteTask(input: {
  task: Task;
  role: Role;
}): { ok: true } | { ok: false; message: string } {
  if (!canDeleteTask(input.role)) {
    return { ok: false, message: 'Only an admin can permanently delete a task.' };
  }
  if (!isArchived(input.task)) {
    return { ok: false, message: 'Archive a task before deleting it permanently.' };
  }
  return { ok: true };
}

export function bulkArchiveDoneTasks(input: {
  tasks: Task[];
  role: Role;
  actorUid: string;
  nowMs: number;
}): { ok: true; tasks: Task[]; count: number } | { ok: false; message: string } {
  if (!canArchiveTask(input.role)) {
    return { ok: false, message: 'Only staff can archive tasks.' };
  }
  const ids = new Set(doneTasksForBulkArchive(input.tasks).map((task) => task.id));
  return {
    ok: true,
    count: ids.size,
    tasks: input.tasks.map((task) => {
      if (!ids.has(task.id)) return task;
      return {
        ...task,
        archived: true,
        archivedAt: input.nowMs,
        archivedBy: input.actorUid,
      };
    }),
  };
}

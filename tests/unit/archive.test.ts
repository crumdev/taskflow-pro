import { describe, expect, it } from 'vitest';
import {
  archiveTask,
  bulkArchiveDoneTasks,
  doneTasksForBulkArchive,
  isArchived,
  permanentlyDeleteTask,
  restoreTask,
} from '../../src/domain/archive';
import { canArchiveTask, canDeleteTask, canRestoreTask } from '../../src/domain/roles';
import { task } from './fixtures';

describe('archive helpers', () => {
  it('treats a missing archived flag as still on the board', () => {
    expect(isArchived(task())).toBe(false);
    expect(isArchived(task({ archived: false }))).toBe(false);
    expect(isArchived(task({ archived: true }))).toBe(true);
  });

  it('lets admin and faculty archive and restore, and only admin permanently delete', () => {
    expect(canArchiveTask('admin')).toBe(true);
    expect(canArchiveTask('faculty')).toBe(true);
    expect(canRestoreTask('admin')).toBe(true);
    expect(canRestoreTask('faculty')).toBe(true);
    expect(canDeleteTask('admin')).toBe(true);
    expect(canDeleteTask('faculty')).toBe(false);
  });

  it('archives a task with archivedAt and archivedBy', () => {
    const result = archiveTask({
      task: task({ id: 'task-4', status: 'done' }),
      role: 'faculty',
      actorUid: 'staff-david',
      nowMs: 1_700_000_000_000,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.task).toMatchObject({
      id: 'task-4',
      archived: true,
      archivedAt: 1_700_000_000_000,
      archivedBy: 'staff-david',
    });
  });

  it('restores an archived task and clears the archive stamp', () => {
    const result = restoreTask({
      task: task({ archived: true, archivedAt: 10, archivedBy: 'staff-david', status: 'done' }),
      role: 'faculty',
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.task.archived).toBe(false);
    expect(result.task.archivedAt).toBeUndefined();
    expect(result.task.archivedBy).toBeUndefined();
  });

  it('blocks faculty from permanently deleting a task', () => {
    const result = permanentlyDeleteTask({
      task: task({ archived: true }),
      role: 'faculty',
    });
    expect(result).toEqual({ ok: false, message: 'Only an admin can permanently delete a task.' });
  });

  it('selects every done task on the board for bulk archive, ignoring the current filter', () => {
    const tasks = [
      task({ id: 'open', status: 'todo' }),
      task({ id: 'done-admin', status: 'done', projectId: 'dept-admin' }),
      task({ id: 'done-facilities', status: 'done', projectId: 'dept-facilities' }),
      task({ id: 'already', status: 'done', archived: true }),
    ];
    expect(doneTasksForBulkArchive(tasks).map((item) => item.id)).toEqual(['done-admin', 'done-facilities']);
  });

  it('archives every selected done task and leaves open tasks alone', () => {
    const tasks = [
      task({ id: 'open', status: 'inprogress' }),
      task({ id: 'done-1', status: 'done' }),
      task({ id: 'done-2', status: 'done' }),
    ];
    const result = bulkArchiveDoneTasks({
      tasks,
      role: 'admin',
      actorUid: 'staff-sarah',
      nowMs: 50,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.count).toBe(2);
    expect(result.tasks.find((item) => item.id === 'open')?.archived).toBeFalsy();
    expect(result.tasks.filter((item) => item.archived).map((item) => item.id)).toEqual(['done-1', 'done-2']);
  });
});

import { describe, expect, it } from 'vitest';
import { nextDueDate, spawnNextOccurrence } from '../../src/domain/recurrence';
import { task } from './fixtures';

describe('nextDueDate', () => {
  it('advances weekly, monthly, and quarterly schedules', () => {
    expect(nextDueDate('2026-03-15', 'weekly', '2026-03-15')).toBe('2026-03-22');
    expect(nextDueDate('2026-01-31', 'monthly', '2026-01-31')).toBe('2026-02-28');
    expect(nextDueDate('2024-01-31', 'monthly', '2024-01-31')).toBe('2024-02-29');
    expect(nextDueDate('2026-01-31', 'quarterly', '2026-01-31')).toBe('2026-04-30');
  });

  it('uses today when the task has no due date', () => {
    expect(nextDueDate('', 'weekly', '2026-05-01')).toBe('2026-05-08');
  });
});

describe('spawnNextOccurrence', () => {
  it('returns null when the task does not repeat', () => {
    const original = task({ recurrence: 'none' });
    expect(spawnNextOccurrence(original, '2026-12-09', 'task-next', 100)).toBeNull();
  });

  it('copies the task forward, resets progress, and leaves the original done task untouched', () => {
    const original = task({
      id: 'task-drill',
      title: 'Monthly fire drill log',
      status: 'done',
      dueDate: '2026-01-31',
      recurrence: 'monthly',
      audience: 'families',
      notes: 'North wing only',
      tags: ['safety'],
      assigneeUid: 'staff-david',
      projectId: 'dept-facilities',
      subtasks: [
        { id: 'st-1', title: 'Check exits', done: true },
        { id: 'st-2', title: 'Log the AED', done: false },
      ],
    });

    const next = spawnNextOccurrence(original, '2026-01-31', 'task-next', 5000);

    expect(next).toMatchObject({
      id: 'task-next',
      title: 'Monthly fire drill log',
      status: 'todo',
      dueDate: '2026-02-28',
      recurrence: 'monthly',
      audience: 'families',
      notes: 'North wing only',
      tags: ['safety'],
      assigneeUid: 'staff-david',
      projectId: 'dept-facilities',
      createdAt: 5000,
    });
    expect(next?.subtasks.map((sub) => sub.done)).toEqual([false, false]);
    expect(original.status).toBe('done');
    expect(original.subtasks[0].done).toBe(true);
    expect(original.dueDate).toBe('2026-01-31');
  });
});

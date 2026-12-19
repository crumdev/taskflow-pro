import { describe, expect, it } from 'vitest';
import { detachDepartment, subtaskProgress } from '../../src/domain/tasks';
import { task } from './fixtures';

describe('subtaskProgress', () => {
  it('reports zero when there are no subtasks', () => {
    expect(subtaskProgress([])).toEqual({ done: 0, total: 0, percent: 0 });
  });

  it('rounds the completed share to a percentage', () => {
    expect(
      subtaskProgress([
        { done: true },
        { done: false },
        { done: true },
        { done: false },
      ]),
    ).toEqual({ done: 2, total: 4, percent: 50 });
    expect(subtaskProgress([{ done: true }, { done: true }])).toEqual({
      done: 2,
      total: 2,
      percent: 100,
    });
  });
});

describe('detachDepartment', () => {
  it('moves tasks from a deleted department to No Department without mutating the input', () => {
    const tasks = [
      task({ id: 'keep', projectId: 'dept-library', title: 'Shelve books' }),
      task({ id: 'other', projectId: 'dept-admin', title: 'Bell schedule' }),
    ];
    const next = detachDepartment(tasks, 'dept-library');
    expect(next.find((item) => item.id === 'keep')?.projectId).toBe('');
    expect(next.find((item) => item.id === 'other')?.projectId).toBe('dept-admin');
    expect(tasks[0].projectId).toBe('dept-library');
  });
});

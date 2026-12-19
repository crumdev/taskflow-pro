import { describe, expect, it } from 'vitest';
import { briefingRows, formatPrintDate } from '../../src/domain/print';
import { task } from './fixtures';

const projects = [
  { id: 'dept-admin', name: 'Administration', color: '#6366f1' },
  { id: 'dept-library', name: 'Library', color: '#10b981' },
];

const members = [
  { uid: 'staff-sarah', name: 'Sarah Jenkins (Principal)', email: 's@school.edu', photoURL: '', role: 'admin' as const },
];

describe('formatPrintDate', () => {
  it('prints a readable English date', () => {
    expect(formatPrintDate(new Date(2026, 11, 19))).toBe('December 19, 2026');
  });
});

describe('briefingRows', () => {
  it('groups the filtered tasks by department and uses assignee names', () => {
    const groups = briefingRows({
      tasks: [
        task({ id: 'a', title: 'Bell schedule', projectId: 'dept-admin', assigneeUid: 'staff-sarah', dueDate: '2026-12-19', status: 'inprogress' }),
        task({ id: 'b', title: 'Shelve books', projectId: 'dept-library', assigneeUid: '', dueDate: '', status: 'todo' }),
        task({ id: 'c', title: 'Loose note', projectId: '', assigneeUid: 'staff-sarah', dueDate: '2026-12-20', status: 'done' }),
      ],
      projects,
      members,
    });
    expect(groups.map((group) => group.label)).toEqual(['Administration', 'Library', 'No Department']);
    expect(groups[0].rows[0]).toEqual({
      title: 'Bell schedule',
      assignee: 'Sarah Jenkins (Principal)',
      dueDate: '2026-12-19',
      status: 'In Progress',
    });
    expect(groups[1].rows[0]).toMatchObject({ assignee: 'Unassigned', dueDate: 'No due date', status: 'To Do' });
    expect(groups[2].rows[0].title).toBe('Loose note');
  });

  it('leaves archived tasks out of the printed briefing', () => {
    const groups = briefingRows({
      tasks: [
        task({ id: 'a', title: 'Bell schedule', projectId: 'dept-admin', assigneeUid: 'staff-sarah', status: 'inprogress' }),
        task({ id: 'archived', title: 'Archived drill', projectId: 'dept-admin', status: 'done', archived: true }),
      ],
      projects,
      members,
    });
    expect(groups.flatMap((group) => group.rows.map((row) => row.title))).toEqual(['Bell schedule']);
  });
});

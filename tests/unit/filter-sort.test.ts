import { describe, expect, it } from 'vitest';
import { getFilteredTasks, groupTasks, sortTasks } from '../../src/domain/filter';
import { task } from './fixtures';

const today = '2026-12-09';

const projects = [
  { id: 'dept-admin', name: 'Administration', color: '#6366f1' },
  { id: 'dept-library', name: 'Library', color: '#10b981' },
];

const members = [
  { uid: 'staff-sarah', name: 'Sarah Jenkins (Principal)', email: 's@school.edu', photoURL: '', role: 'admin' as const },
  { uid: 'staff-elena', name: 'Elena Rostova (IEP Coord)', email: 'e@school.edu', photoURL: '', role: 'faculty' as const },
];

function filter(partial: Record<string, unknown> = {}) {
  return getFilteredTasks({
    tasks: [],
    projects,
    members,
    filterType: 'smart',
    filterValue: 'all',
    searchQuery: '',
    currentUserUid: 'staff-sarah',
    todayISO: today,
    ...partial,
  });
}

describe('getFilteredTasks', () => {
  const tasks = [
    task({ id: 'mine', title: 'Bell schedule', assigneeUid: 'staff-sarah', status: 'inprogress', dueDate: today, priority: 'high', projectId: 'dept-admin', notes: 'lunch duty', tags: ['schedule'] }),
    task({ id: 'mine-done', title: 'Done roster', assigneeUid: 'staff-sarah', status: 'done', dueDate: today, priority: 'high' }),
    task({ id: 'elena', title: 'IEP calendar audit', assigneeUid: 'staff-elena', status: 'todo', dueDate: today, priority: 'urgent', projectId: 'dept-admin', notes: 'parent notices' }),
    task({ id: 'later', title: 'STEM carts', assigneeUid: 'staff-marcus', status: 'todo', dueDate: '2026-12-20', priority: 'medium', projectId: 'dept-library' }),
    task({ id: 'family', title: 'Spring conference week', assigneeUid: 'staff-alex', status: 'todo', dueDate: '2026-12-18', priority: 'low' }),
  ];

  it('filters smart views', () => {
    expect(filter({ tasks, filterValue: 'my' }).map((item) => item.id)).toEqual(['mine']);
    expect(filter({ tasks, filterValue: 'all' }).map((item) => item.id)).toEqual(tasks.map((item) => item.id));
  });

  it('hides archived tasks from the board filters', () => {
    const withArchived = [
      ...tasks,
      task({ id: 'archived-done', title: 'Archived drill', status: 'done', archived: true }),
    ];
    expect(filter({ tasks: withArchived, filterValue: 'all' }).map((item) => item.id)).toEqual(tasks.map((item) => item.id));
    expect(filter({ tasks: withArchived, filterValue: 'archived' }).map((item) => item.id)).toEqual(['archived-done']);
    expect(filter({ tasks, filterValue: 'today' }).map((item) => item.id)).toEqual(['mine', 'elena']);
    expect(filter({ tasks, filterValue: 'upcoming' }).map((item) => item.id)).toEqual(['later', 'family']);
    expect(filter({ tasks, filterValue: 'high' }).map((item) => item.id)).toEqual(['mine', 'elena']);
  });

  it('returns no personal tasks when nobody is signed in', () => {
    expect(filter({ tasks, filterValue: 'my', currentUserUid: null })).toEqual([]);
  });

  it('filters by department and assignee, including completed work', () => {
    expect(filter({ tasks, filterType: 'project', filterValue: 'dept-library' }).map((item) => item.id)).toEqual(['later']);
    expect(filter({ tasks, filterType: 'assignee', filterValue: 'staff-sarah' }).map((item) => item.id)).toEqual(['mine', 'mine-done']);
  });

  it('searches title, notes, tags, department, and assignee', () => {
    expect(filter({ tasks, searchQuery: 'lunch' }).map((item) => item.id)).toEqual(['mine']);
    expect(filter({ tasks, searchQuery: 'SCHEDULE' }).map((item) => item.id)).toEqual(['mine']);
    expect(filter({ tasks, searchQuery: 'library' }).map((item) => item.id)).toEqual(['later']);
    expect(filter({ tasks, searchQuery: 'elena' }).map((item) => item.id)).toEqual(['elena']);
  });

});

describe('sortTasks', () => {
  it('sorts by newest, due date, and priority without mutating the input', () => {
    const tasks = [
      task({ id: 'low-late', priority: 'low', dueDate: '2026-12-20', createdAt: 10 }),
      task({ id: 'urgent-soon', priority: 'urgent', dueDate: '2026-12-01', createdAt: 20 }),
      task({ id: 'med-mid', priority: 'medium', dueDate: '2026-12-10', createdAt: 30 }),
      task({ id: 'no-due', priority: 'high', dueDate: '', createdAt: 5 }),
    ];
    expect(sortTasks(tasks, 'created').map((item) => item.id)).toEqual(['med-mid', 'urgent-soon', 'low-late', 'no-due']);
    expect(sortTasks(tasks, 'due').map((item) => item.id)).toEqual(['urgent-soon', 'med-mid', 'low-late', 'no-due']);
    expect(sortTasks(tasks, 'priority').map((item) => item.id)).toEqual(['urgent-soon', 'no-due', 'med-mid', 'low-late']);
    expect(tasks.map((item) => item.id)).toEqual(['low-late', 'urgent-soon', 'med-mid', 'no-due']);
  });
});

describe('groupTasks', () => {
  const tasks = [
    task({ id: 'todo-admin', status: 'todo', projectId: 'dept-admin', assigneeUid: 'staff-sarah' }),
    task({ id: 'done-admin', status: 'done', projectId: 'dept-admin', assigneeUid: 'staff-elena' }),
    task({ id: 'todo-none', status: 'inprogress', projectId: '', assigneeUid: '' }),
  ];

  it('groups by status in board order and drops empty groups', () => {
    expect(groupTasks(tasks, 'status', projects, members).map((group) => group.key)).toEqual(['todo', 'inprogress', 'done']);
  });

  it('groups by department and puts unaffiliated work under No Department', () => {
    const groups = groupTasks(tasks, 'project', projects, members);
    expect(groups.map((group) => group.label)).toEqual(['Administration', 'No Department']);
    expect(groups[0].items.map((item) => item.id)).toEqual(['todo-admin', 'done-admin']);
    expect(groups[1].items.map((item) => item.id)).toEqual(['todo-none']);
  });

  it('groups by assignee and puts unaffiliated work under Unassigned', () => {
    const groups = groupTasks(tasks, 'assignee', projects, members);
    expect(groups.map((group) => group.label)).toEqual([
      'Sarah Jenkins (Principal)',
      'Elena Rostova (IEP Coord)',
      'Unassigned',
    ]);
  });
});

import { describe, expect, it } from 'vitest';
import { sanitizeMember, sanitizeProject, sanitizeTask, sanitizeWorkspaceImport } from '../../src/domain/sanitize';

describe('sanitizeTask', () => {
  it('drops records that are not tasks', () => {
    expect(sanitizeTask(null)).toBeNull();
    expect(sanitizeTask({ id: 't1' })).toBeNull();
    expect(sanitizeTask({ id: 't1', title: 12 })).toBeNull();
  });

  it('keeps only the task fields the board stores', () => {
    const clean = sanitizeTask({
      id: 't1',
      title: 'Conference week sign-up',
      notes: 'Tables in the gym',
      tags: ['office'],
      extra: 'nope',
      phone: '555-0100',
      audience: 'families',
      subtasks: [{ id: 's1', title: 'Post the flyer', done: false, secret: 'nope' }],
    });
    expect(clean).toEqual({
      id: 't1',
      title: 'Conference week sign-up',
      notes: 'Tables in the gym',
      tags: ['office'],
      status: 'todo',
      priority: 'medium',
      projectId: '',
      assigneeUid: '',
      dueDate: '',
      subtasks: [{ id: 's1', title: 'Post the flyer', done: false }],
      createdAt: expect.any(Number),
      updatedBy: 'Local Staff',
      recurrence: 'none',
      createdByUid: '',
    });
    expect(clean && 'extra' in clean).toBe(false);
    expect(clean && 'phone' in clean).toBe(false);
    expect(clean && 'audience' in clean).toBe(false);
  });

  it('keeps archive fields and drops unknown extras', () => {
    const clean = sanitizeTask({
      id: 't-arch',
      title: 'Archived drill',
      archived: true,
      archivedAt: 42,
      archivedBy: 'staff-david',
      extra: 'nope',
    });
    expect(clean).toMatchObject({
      archived: true,
      archivedAt: 42,
      archivedBy: 'staff-david',
    });
    expect(clean && 'extra' in clean).toBe(false);
  });

  it('rejects a status or repeat value outside the known sets', () => {
    const clean = sanitizeTask({
      id: 't2',
      title: 'Drill',
      status: 'archived',
      recurrence: 'daily',
    });
    expect(clean).toMatchObject({ status: 'todo', recurrence: 'none' });
  });
});

describe('sanitizeProject', () => {
  it('keeps id, name, and a hex color', () => {
    expect(sanitizeProject({ id: 'dept-lib', name: 'Library', color: '#10b981', phone: '555' })).toEqual({
      id: 'dept-lib',
      name: 'Library',
      color: '#10b981',
    });
    expect(sanitizeProject({ id: 'dept-lib', name: 'Library', color: 'red;}</style>' })).toEqual({
      id: 'dept-lib',
      name: 'Library',
      color: '#6366f1',
    });
    expect(sanitizeProject({ name: 'Missing id' })).toBeNull();
  });
});

describe('sanitizeMember', () => {
  it('keeps staff fields and stores any other role as faculty', () => {
    expect(sanitizeMember({
      uid: 'p1',
      name: 'Alex Rivera',
      email: 'a@school.edu',
      role: 'admin',
      phone: '555-0199',
      address: '12 Oak',
    })).toEqual({
      uid: 'p1',
      name: 'Alex Rivera',
      email: 'a@school.edu',
      photoURL: '',
      role: 'admin',
      status: 'approved',
    });
    expect(sanitizeMember({ uid: 'p2', name: 'Pat Lee', role: 'parent' })?.role).toBe('faculty');
    expect(sanitizeMember({ uid: 'p3', name: 'Legacy Staff', role: 'teacher' })?.role).toBe('faculty');
    expect(sanitizeMember({ uid: 'p4', name: 'New Staff', role: 'faculty' })?.role).toBe('faculty');
  });
});

describe('sanitizeWorkspaceImport', () => {
  it('keeps valid rows and drops fields outside the allowlist', () => {
    const result = sanitizeWorkspaceImport({
      projects: [
        { id: 'dept-lib', name: 'Library', color: '#10b981', phone: '555' },
        { name: 'Missing id' },
      ],
      members: [
        { uid: 'p1', name: 'Alex Rivera', email: 'a@school.edu', role: 'faculty', phone: '555-0199' },
      ],
      tasks: [
        { id: 't1', title: 'Family reading night', extra: 'drop me' },
        { title: 'no id' },
      ],
    });
    expect(result.projects).toEqual([{ id: 'dept-lib', name: 'Library', color: '#10b981' }]);
    expect(result.members[0]).toEqual({
      uid: 'p1',
      name: 'Alex Rivera',
      email: 'a@school.edu',
      photoURL: '',
      role: 'faculty',
      status: 'approved',
    });
    expect(result.members[0] && 'phone' in result.members[0]).toBe(false);
    expect(result.tasks.map((item) => item.id)).toEqual(['t1']);
    expect(result.tasks[0] && 'extra' in result.tasks[0]).toBe(false);
  });
});

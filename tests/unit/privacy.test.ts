import { describe, expect, it } from 'vitest';
import { containsLikelyStudentPii, sanitizeTask, sanitizeWorkspaceImport } from '../../src/domain/privacy';

describe('sanitizeTask', () => {
  it('drops records that are not tasks', () => {
    expect(sanitizeTask(null)).toBeNull();
    expect(sanitizeTask({ id: 't1' })).toBeNull();
    expect(sanitizeTask({ id: 't1', title: 12 })).toBeNull();
  });

  it('strips student identifiers and keeps the staff-work fields', () => {
    const clean = sanitizeTask({
      id: 't1',
      title: 'Conference week sign-up',
      studentName: 'Ava Student',
      studentId: '44921',
      dateOfBirth: '2014-04-02',
      ssn: '123-45-6789',
      gradeLevel: '4',
      guardianPhone: '555-0100',
      notes: 'Tables in the gym',
      tags: ['families'],
      subtasks: [{ id: 's1', title: 'Post the flyer', done: false, secret: 'nope' }],
    });
    expect(clean).toMatchObject({
      id: 't1',
      title: 'Conference week sign-up',
      notes: 'Tables in the gym',
      audience: 'staff',
      recurrence: 'none',
      status: 'todo',
    });
    expect(clean && 'studentName' in clean).toBe(false);
    expect(clean && 'ssn' in clean).toBe(false);
    expect(clean?.subtasks).toEqual([{ id: 's1', title: 'Post the flyer', done: false }]);
  });

  it('rejects an audience or status outside the known sets', () => {
    const clean = sanitizeTask({
      id: 't2',
      title: 'Drill',
      audience: 'students',
      status: 'archived',
      recurrence: 'daily',
    });
    expect(clean).toMatchObject({ audience: 'staff', status: 'todo', recurrence: 'none' });
  });
});

describe('containsLikelyStudentPii', () => {
  it('flags national ids, student ids, and birthdates', () => {
    expect(containsLikelyStudentPii('SSN 123-45-6789 is on the form')).toBe(true);
    expect(containsLikelyStudentPii('Student ID: 44921')).toBe(true);
    expect(containsLikelyStudentPii('DOB: 2014-04-02')).toBe(true);
    expect(containsLikelyStudentPii('social security number on file')).toBe(true);
  });

  it('does not flag ordinary staff work', () => {
    expect(containsLikelyStudentPii('Order STEM Lab Chromebook Charging Carts')).toBe(false);
    expect(containsLikelyStudentPii('Q3 Annual IEP Review Calendar Audit')).toBe(false);
  });
});

describe('sanitizeWorkspaceImport', () => {
  it('keeps valid rows and drops extra person fields', () => {
    const result = sanitizeWorkspaceImport({
      projects: [
        { id: 'dept-lib', name: 'Library', color: 'red;}</style>', phone: '555' },
        { name: 'Missing id' },
      ],
      members: [
        { uid: 'p1', name: 'Alex Rivera (Parent)', email: 'a@school.edu', role: 'parent', phone: '555-0199', address: '12 Oak' },
      ],
      tasks: [
        { id: 't1', title: 'Family reading night', studentName: 'Ava' },
        { title: 'no id' },
      ],
    });
    expect(result.projects).toEqual([{ id: 'dept-lib', name: 'Library', color: '#6366f1' }]);
    expect(result.members[0]).toEqual({
      uid: 'p1',
      name: 'Alex Rivera (Parent)',
      email: 'a@school.edu',
      photoURL: '',
      role: 'parent',
    });
    expect(result.members[0] && 'phone' in result.members[0]).toBe(false);
    expect(result.tasks.map((item) => item.id)).toEqual(['t1']);
    expect(result.tasks[0] && 'studentName' in result.tasks[0]).toBe(false);
  });
});

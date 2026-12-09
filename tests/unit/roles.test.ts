import { describe, expect, it } from 'vitest';
import { getFilteredTasks } from '../../src/domain/filter';
import {
  canCreateDepartment,
  canDeleteDepartment,
  canDeleteTask,
  canEditTasks,
  canManageRoles,
  canResetWorkspace,
  effectiveRole,
  initialMemberRole,
  visibleTasks,
} from '../../src/domain/roles';
import type { Member, Project } from '../../src/domain/types';
import { task } from './fixtures';

describe('role permissions', () => {
  it('lets admins delete departments, reset the workspace, and change roles', () => {
    expect(canDeleteDepartment('admin')).toBe(true);
    expect(canResetWorkspace('admin')).toBe(true);
    expect(canManageRoles('admin')).toBe(true);
    expect(canDeleteDepartment('teacher')).toBe(false);
    expect(canResetWorkspace('teacher')).toBe(false);
    expect(canManageRoles('parent')).toBe(false);
  });

  it('lets staff edit the shared board and keeps parents read-only', () => {
    expect(canEditTasks('admin')).toBe(true);
    expect(canEditTasks('teacher')).toBe(true);
    expect(canEditTasks('parent')).toBe(false);
    expect(canCreateDepartment('teacher')).toBe(true);
    expect(canCreateDepartment('parent')).toBe(false);
    expect(canDeleteTask('teacher')).toBe(true);
    expect(canDeleteTask('parent')).toBe(false);
  });

  it('treats a signed-out local demo as the person at the keyboard, not as a parent lock', () => {
    expect(effectiveRole(null)).toBe('admin');
    expect(effectiveRole(undefined)).toBe('admin');
    expect(effectiveRole('parent')).toBe('parent');
  });

  it('makes the first listed admin an admin and everyone else a teacher', () => {
    expect(initialMemberRole('u1', ['u1'])).toBe('admin');
    expect(initialMemberRole('u2', ['u1'])).toBe('teacher');
    expect(initialMemberRole('u2', [])).toBe('teacher');
  });

  it('shows parents only tasks marked for families', () => {
    const tasks = [
      task({ id: 'staff', title: 'Bell schedule', audience: 'staff' }),
      task({ id: 'family', title: 'Conference week', audience: 'families' }),
    ];
    expect(visibleTasks('parent', tasks).map((item) => item.id)).toEqual(['family']);
    expect(visibleTasks('teacher', tasks).map((item) => item.id)).toEqual(['staff', 'family']);
    expect(visibleTasks('admin', tasks)).toHaveLength(2);
  });
});

describe('parent task list', () => {
  it('applies the family-only rule inside the main filter', () => {
    const projects: Project[] = [];
    const members: Member[] = [];
    const tasks = [
      task({ id: 'staff', title: 'Staff only', audience: 'staff' }),
      task({ id: 'family', title: 'Family night', audience: 'families' }),
    ];
    const ids = getFilteredTasks({
      tasks,
      projects,
      members,
      filterType: 'smart',
      filterValue: 'all',
      searchQuery: '',
      currentUserUid: 'staff-alex',
      todayISO: '2026-12-09',
      role: 'parent',
    }).map((item) => item.id);
    expect(ids).toEqual(['family']);
  });
});

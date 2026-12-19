import { describe, expect, it } from 'vitest';
import {
  canCreateDepartment,
  canDeleteDepartment,
  canDeleteTask,
  canEditTasks,
  canManageRoles,
  canResetWorkspace,
  effectiveRole,
  initialMemberRole,
} from '../../src/domain/roles';

describe('role permissions', () => {
  it('lets admins delete departments, reset the workspace, and change roles', () => {
    expect(canDeleteDepartment('admin')).toBe(true);
    expect(canResetWorkspace('admin')).toBe(true);
    expect(canManageRoles('admin')).toBe(true);
    expect(canDeleteDepartment('teacher')).toBe(false);
    expect(canResetWorkspace('teacher')).toBe(false);
    expect(canManageRoles('teacher')).toBe(false);
  });

  it('lets admins and teachers edit the shared board', () => {
    expect(canEditTasks('admin')).toBe(true);
    expect(canEditTasks('teacher')).toBe(true);
    expect(canCreateDepartment('admin')).toBe(true);
    expect(canCreateDepartment('teacher')).toBe(true);
    expect(canDeleteTask('admin')).toBe(true);
    expect(canDeleteTask('teacher')).toBe(true);
  });

  it('treats a signed-out local demo as an admin at the keyboard', () => {
    expect(effectiveRole(null)).toBe('admin');
    expect(effectiveRole(undefined)).toBe('admin');
    expect(effectiveRole('teacher')).toBe('teacher');
  });

  it('makes the first listed admin an admin and everyone else a teacher', () => {
    expect(initialMemberRole('u1', ['u1'])).toBe('admin');
    expect(initialMemberRole('u2', ['u1'])).toBe('teacher');
    expect(initialMemberRole('u2', [])).toBe('teacher');
  });
});

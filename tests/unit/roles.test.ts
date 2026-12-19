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
  normalizeRole,
} from '../../src/domain/roles';

describe('role permissions', () => {
  it('lets admins delete departments, reset the workspace, and change roles', () => {
    expect(canDeleteDepartment('admin')).toBe(true);
    expect(canResetWorkspace('admin')).toBe(true);
    expect(canManageRoles('admin')).toBe(true);
    expect(canDeleteDepartment('faculty')).toBe(false);
    expect(canResetWorkspace('faculty')).toBe(false);
    expect(canManageRoles('faculty')).toBe(false);
  });

  it('lets admins and faculty edit the shared board', () => {
    expect(canEditTasks('admin')).toBe(true);
    expect(canEditTasks('faculty')).toBe(true);
    expect(canCreateDepartment('admin')).toBe(true);
    expect(canCreateDepartment('faculty')).toBe(true);
    expect(canDeleteTask('admin')).toBe(true);
    expect(canDeleteTask('faculty')).toBe(false);
  });

  it('treats a signed-out local demo as an admin at the keyboard', () => {
    expect(effectiveRole(null)).toBe('admin');
    expect(effectiveRole(undefined)).toBe('admin');
    expect(effectiveRole('faculty')).toBe('faculty');
  });

  it('makes the first listed admin an admin and everyone else faculty', () => {
    expect(initialMemberRole('u1', ['u1'])).toBe('admin');
    expect(initialMemberRole('u2', ['u1'])).toBe('faculty');
    expect(initialMemberRole('u2', [])).toBe('faculty');
  });

  it('treats a legacy teacher value as faculty', () => {
    expect(normalizeRole('teacher')).toBe('faculty');
    expect(normalizeRole('faculty')).toBe('faculty');
    expect(normalizeRole('admin')).toBe('admin');
    expect(normalizeRole('parent')).toBe('faculty');
  });
});

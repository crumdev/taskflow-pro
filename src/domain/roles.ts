import type { Audience, Role } from './types';

export function canDeleteDepartment(role: Role): boolean {
  return role === 'admin';
}

export function canResetWorkspace(role: Role): boolean {
  return role === 'admin';
}

export function canManageRoles(role: Role): boolean {
  return role === 'admin';
}

export function canEditTasks(role: Role): boolean {
  return role === 'admin' || role === 'teacher';
}

export function canCreateDepartment(role: Role): boolean {
  return role === 'admin' || role === 'teacher';
}

export function canDeleteTask(role: Role): boolean {
  return role === 'admin' || role === 'teacher';
}

/**
 * With nobody signed in, the person at this computer can use the local demo.
 * That is not a security boundary. Firestore rules enforce roles after sign-in.
 */
export function effectiveRole(role: Role | null | undefined): Role {
  return role ?? 'admin';
}

/** The first person to create the workspace settings document is the admin. Later sign-ins start as teachers. */
export function initialMemberRole(uid: string, adminUids: readonly string[]): Role {
  return adminUids.includes(uid) ? 'admin' : 'teacher';
}

export function visibleTasks<T extends { audience: Audience }>(role: Role, tasks: T[]): T[] {
  if (role === 'parent') return tasks.filter((task) => task.audience === 'families');
  return [...tasks];
}

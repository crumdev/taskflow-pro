import type { Role } from './types';

/** Map a stored role onto the two current values. Legacy `teacher` is faculty. */
export function normalizeRole(value: unknown): Role {
  return value === 'admin' ? 'admin' : 'faculty';
}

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
  return role === 'admin' || role === 'faculty';
}

export function canCreateDepartment(role: Role): boolean {
  return role === 'admin' || role === 'faculty';
}

export function canArchiveTask(role: Role): boolean {
  return role === 'admin' || role === 'faculty';
}

export function canRestoreTask(role: Role): boolean {
  return role === 'admin' || role === 'faculty';
}

export function canDeleteTask(role: Role): boolean {
  return role === 'admin';
}

/**
 * With nobody signed in, the person at this computer can use the local demo.
 * That is not a security boundary. Firestore rules enforce roles after sign-in.
 */
export function effectiveRole(role: Role | null | undefined): Role {
  return role ?? 'admin';
}

/** The first person to create the workspace settings document is the admin. Later sign-ins start as faculty. */
export function initialMemberRole(uid: string, adminUids: readonly string[]): Role {
  return adminUids.includes(uid) ? 'admin' : 'faculty';
}

import { canManageRoles } from './roles';
import type { Member, Role } from './types';

export const LAST_ADMIN_MESSAGE =
  'This is the last admin. Promote another staff member to admin before changing this role.';

export type RoleChangeFailure = {
  ok: false;
  reason: 'forbidden' | 'not-found' | 'invalid-role' | 'last-admin';
  message: string;
};

export type RoleChangeSuccess = {
  ok: true;
  members: Member[];
  adminUids: string[];
};

export type RoleChangeResult = RoleChangeSuccess | RoleChangeFailure;

export function adminUidsFromMembers(members: readonly Member[]): string[] {
  return members.filter((member) => member.role === 'admin').map((member) => member.uid);
}

export function isLastAdmin(members: readonly Member[], uid: string): boolean {
  const admins = members.filter((member) => member.role === 'admin');
  return admins.length === 1 && admins[0]?.uid === uid;
}

function isRole(value: string): value is Role {
  return value === 'admin' || value === 'teacher';
}

/** Apply an admin role change. Teachers cannot change roles. The last admin cannot be demoted. */
export function applyRoleChange(input: {
  actorRole: Role;
  members: readonly Member[];
  targetUid: string;
  nextRole: Role;
}): RoleChangeResult {
  if (!canManageRoles(input.actorRole)) {
    return { ok: false, reason: 'forbidden', message: 'Only an admin can change staff roles.' };
  }
  if (!isRole(input.nextRole)) {
    return { ok: false, reason: 'invalid-role', message: 'Roles are admin or teacher.' };
  }
  const target = input.members.find((member) => member.uid === input.targetUid);
  if (!target) {
    return { ok: false, reason: 'not-found', message: 'That staff member is not on this board.' };
  }
  if (target.role === input.nextRole) {
    return { ok: true, members: [...input.members], adminUids: adminUidsFromMembers(input.members) };
  }
  if (target.role === 'admin' && input.nextRole === 'teacher' && isLastAdmin(input.members, target.uid)) {
    return { ok: false, reason: 'last-admin', message: LAST_ADMIN_MESSAGE };
  }
  const members = input.members.map((member) =>
    member.uid === target.uid ? { ...member, role: input.nextRole } : member,
  );
  return { ok: true, members, adminUids: adminUidsFromMembers(members) };
}

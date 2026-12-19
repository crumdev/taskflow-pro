import { describe, expect, it } from 'vitest';
import {
  LAST_ADMIN_MESSAGE,
  adminUidsFromMembers,
  applyRoleChange,
  isLastAdmin,
} from '../../src/domain/role-change';
import type { Member } from '../../src/domain/types';

const sarah: Member = {
  uid: 'staff-sarah',
  name: 'Sarah Jenkins (Principal)',
  email: 's.jenkins@oakridge.edu',
  photoURL: '',
  role: 'admin',
};

const marcus: Member = {
  uid: 'staff-marcus',
  name: 'Marcus Rivera (Dept Chair)',
  email: 'm.rivera@oakridge.edu',
  photoURL: '',
  role: 'faculty',
};

const elena: Member = {
  uid: 'staff-elena',
  name: 'Elena Rostova (IEP Coord)',
  email: 'e.rostova@oakridge.edu',
  photoURL: '',
  role: 'faculty',
};

describe('applyRoleChange', () => {
  it('lets an admin promote a faculty member and records the new admin uid', () => {
    const result = applyRoleChange({
      actorRole: 'admin',
      members: [sarah, marcus, elena],
      targetUid: 'staff-marcus',
      nextRole: 'admin',
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.members.find((member) => member.uid === 'staff-marcus')?.role).toBe('admin');
    expect(result.adminUids).toEqual(['staff-sarah', 'staff-marcus']);
  });

  it('lets an admin demote themselves when another admin remains', () => {
    const promoted = applyRoleChange({
      actorRole: 'admin',
      members: [sarah, marcus],
      targetUid: 'staff-marcus',
      nextRole: 'admin',
    });
    expect(promoted.ok).toBe(true);
    if (!promoted.ok) return;
    const result = applyRoleChange({
      actorRole: 'admin',
      members: promoted.members,
      targetUid: 'staff-sarah',
      nextRole: 'faculty',
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.members.find((member) => member.uid === 'staff-sarah')?.role).toBe('faculty');
    expect(result.adminUids).toEqual(['staff-marcus']);
  });

  it('blocks faculty from changing anyone\'s role', () => {
    const result = applyRoleChange({
      actorRole: 'faculty',
      members: [sarah, marcus],
      targetUid: 'staff-marcus',
      nextRole: 'admin',
    });
    expect(result).toEqual({
      ok: false,
      reason: 'forbidden',
      message: 'Only an admin can change staff roles.',
    });
  });

  it('refuses to demote the last remaining admin and explains why', () => {
    const result = applyRoleChange({
      actorRole: 'admin',
      members: [sarah, marcus],
      targetUid: 'staff-sarah',
      nextRole: 'faculty',
    });
    expect(result).toEqual({
      ok: false,
      reason: 'last-admin',
      message: LAST_ADMIN_MESSAGE,
    });
    expect(LAST_ADMIN_MESSAGE.toLowerCase()).toContain('last admin');
  });

  it('treats a no-op role change as success without rewriting the list', () => {
    const members = [sarah, marcus];
    const result = applyRoleChange({
      actorRole: 'admin',
      members,
      targetUid: 'staff-marcus',
      nextRole: 'faculty',
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.members).toEqual(members);
    expect(result.adminUids).toEqual(['staff-sarah']);
  });

  it('rejects a missing staff member and a role outside admin or faculty', () => {
    expect(applyRoleChange({
      actorRole: 'admin',
      members: [sarah, marcus],
      targetUid: 'missing',
      nextRole: 'faculty',
    }).ok).toBe(false);
    expect(applyRoleChange({
      actorRole: 'admin',
      members: [sarah, marcus],
      targetUid: 'staff-marcus',
      nextRole: 'parent' as 'faculty',
    }).ok).toBe(false);
  });
});

describe('isLastAdmin', () => {
  it('is true only for the sole admin', () => {
    expect(isLastAdmin([sarah, marcus], 'staff-sarah')).toBe(true);
    expect(isLastAdmin([sarah, marcus], 'staff-marcus')).toBe(false);
    expect(isLastAdmin([{ ...sarah }, { ...marcus, role: 'admin' }], 'staff-sarah')).toBe(false);
  });
});

describe('adminUidsFromMembers', () => {
  it('lists every admin uid in member order', () => {
    expect(adminUidsFromMembers([sarah, marcus, { ...elena, role: 'admin' }])).toEqual([
      'staff-sarah',
      'staff-elena',
    ]);
  });
});

import { canManageRoles } from './roles';
import type { Role } from './types';

export type MembershipStatus = 'pending' | 'approved' | 'denied';

export function membershipStatus(member: { status?: unknown }): MembershipStatus {
  if (member.status === 'pending' || member.status === 'denied' || member.status === 'approved') {
    return member.status;
  }
  return 'approved';
}

export function emailMatchesDomain(email: string, domain: string): boolean {
  const normalized = domain.trim().toLowerCase();
  if (!normalized) return false;
  return email.trim().toLowerCase().endsWith(`@${normalized}`);
}

export function nextMembershipOnSignIn(input: {
  isFirstUser: boolean;
  autoApproveDomain: boolean;
  trustedDomain: string;
  verifiedEmail: string;
}): { role: Role; status: MembershipStatus } {
  if (input.isFirstUser) return { role: 'admin', status: 'approved' };
  if (input.autoApproveDomain && emailMatchesDomain(input.verifiedEmail, input.trustedDomain)) {
    return { role: 'faculty', status: 'approved' };
  }
  return { role: 'faculty', status: 'pending' };
}

export function canReviewRequests(role: Role): boolean {
  return canManageRoles(role);
}

export function reRequestAccess(status: MembershipStatus): { ok: true; status: 'pending' } | { ok: false; message: string } {
  if (status !== 'denied') {
    return { ok: false, message: 'Only a denied request can be sent again.' };
  }
  return { ok: true, status: 'pending' };
}

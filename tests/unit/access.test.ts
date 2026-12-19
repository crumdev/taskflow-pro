import { describe, expect, it } from 'vitest';
import {
  canReviewRequests,
  membershipStatus,
  nextMembershipOnSignIn,
  reRequestAccess,
} from '../../src/domain/access';

describe('membershipStatus', () => {
  it('treats a missing status as approved so older members stay on the board', () => {
    expect(membershipStatus({})).toBe('approved');
    expect(membershipStatus({ status: 'pending' })).toBe('pending');
    expect(membershipStatus({ status: 'denied' })).toBe('denied');
    expect(membershipStatus({ status: 'approved' })).toBe('approved');
  });
});

describe('nextMembershipOnSignIn', () => {
  it('makes the first person an approved admin', () => {
    expect(nextMembershipOnSignIn({
      isFirstUser: true,
      autoApproveDomain: false,
      trustedDomain: '',
      verifiedEmail: 'ada@yourschool.org',
    })).toEqual({ role: 'admin', status: 'approved' });
  });

  it('puts a later sign-in in pending when auto-approve is off', () => {
    expect(nextMembershipOnSignIn({
      isFirstUser: false,
      autoApproveDomain: false,
      trustedDomain: 'yourschool.org',
      verifiedEmail: 'terry@yourschool.org',
    })).toEqual({ role: 'faculty', status: 'pending' });
  });

  it('auto-approves a verified school email as faculty when the setting is on', () => {
    expect(nextMembershipOnSignIn({
      isFirstUser: false,
      autoApproveDomain: true,
      trustedDomain: 'yourschool.org',
      verifiedEmail: 'terry@yourschool.org',
    })).toEqual({ role: 'faculty', status: 'approved' });
  });

  it('still queues a personal account when auto-approve is on', () => {
    expect(nextMembershipOnSignIn({
      isFirstUser: false,
      autoApproveDomain: true,
      trustedDomain: 'yourschool.org',
      verifiedEmail: 'nathan@gmail.com',
    })).toEqual({ role: 'faculty', status: 'pending' });
  });
});

describe('canReviewRequests', () => {
  it('lets only an admin approve or deny', () => {
    expect(canReviewRequests('admin')).toBe(true);
    expect(canReviewRequests('faculty')).toBe(false);
  });
});

describe('reRequestAccess', () => {
  it('lets a denied user return to pending and blocks anyone else', () => {
    expect(reRequestAccess('denied')).toEqual({ ok: true, status: 'pending' });
    expect(reRequestAccess('pending').ok).toBe(false);
    expect(reRequestAccess('approved').ok).toBe(false);
  });
});

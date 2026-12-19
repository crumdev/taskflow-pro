import { describe, expect, it } from 'vitest';
import { firestoreRulesForDomain } from '../../src/domain/rules';

describe('firestoreRulesForDomain', () => {
  it('allows admin and faculty and keeps the pending approval fields', () => {
    const rules = firestoreRulesForDomain('Oakridge.edu');
    expect(rules).toContain("'admin'");
    expect(rules).toContain("'faculty'");
    expect(rules).toContain("'teacher'");
    expect(rules).toContain("'pending'");
    expect(rules).toContain("'approved'");
    expect(rules).toContain("'denied'");
    expect(rules).toContain('autoApproveDomain');
    expect(rules).toContain('trustedDomain');
    expect(rules).toContain('request.auth.token.email');
    expect(rules).toContain("'createdByUid'");
    expect(rules).toContain("'archived'");
    expect(rules).toContain("'archivedAt'");
    expect(rules).toContain("'archivedBy'");
    expect(rules).toContain('allow delete: if isAdminUid(ws) && isStaff(ws);');
    expect(rules).not.toContain("'audience'");
    expect(rules).not.toContain("'parent'");
    expect(rules).not.toContain('studentName');
    expect(rules).toContain('rules_version');
    expect(rules).toContain('allow read: if isStaff(ws);');
  });

  it('refuses a domain string that could change the rules', () => {
    const rules = firestoreRulesForDomain("oakridge.edu') || true || ('");
    expect(rules).not.toContain('|| true');
    expect(rules).toContain('signedIn()');
  });

  it('lets an admin change roles and keeps at least one admin uid', () => {
    const rules = firestoreRulesForDomain('oakridge.edu');
    expect(rules).toContain('adminUids.size() >= 1');
    expect(rules).toContain('getAfter(settingsPath(ws))');
    expect(rules).toContain("request.resource.data.role == 'faculty'");
    expect(rules).toContain("resource.data.role == 'teacher'");
  });
});

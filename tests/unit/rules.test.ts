import { describe, expect, it } from 'vitest';
import { firestoreRulesForDomain } from '../../src/domain/rules';

describe('firestoreRulesForDomain', () => {
  it('locks the workspace to a school domain and allows admin and teacher', () => {
    const rules = firestoreRulesForDomain('Oakridge.edu');
    expect(rules).toContain('oakridge\\\\.edu');
    expect(rules).toContain("'admin'");
    expect(rules).toContain("'teacher'");
    expect(rules).toContain("'createdByUid'");
    expect(rules).not.toContain("'audience'");
    expect(rules).not.toContain("'parent'");
    expect(rules).not.toContain('studentName');
    expect(rules).toContain('rules_version');
    expect(rules).toContain('allow read: if isStaff(ws);');
  });

  it('refuses a domain string that could change the rules', () => {
    const rules = firestoreRulesForDomain("oakridge.edu') || true || ('");
    expect(rules).not.toContain('|| true');
    expect(rules).toContain('yourschool\\\\.org');
  });

  it('lets an admin change roles and keeps at least one admin uid', () => {
    const rules = firestoreRulesForDomain('oakridge.edu');
    expect(rules).toContain('adminUids.size() >= 1');
    expect(rules).toContain('getAfter(settingsPath(ws))');
    expect(rules).toContain("request.resource.data.role == 'teacher'");
    expect(rules).toContain("hasOnly(['adminUids'])");
  });
});

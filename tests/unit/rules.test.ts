import { describe, expect, it } from 'vitest';
import { firestoreRulesForDomain } from '../../src/domain/rules';

describe('firestoreRulesForDomain', () => {
  it('locks the workspace to a school domain and separates admin, teacher, and parent', () => {
    const rules = firestoreRulesForDomain('Oakridge.edu');
    expect(rules).toContain('oakridge\\.edu');
    expect(rules).toContain("'admin'");
    expect(rules).toContain("'teacher'");
    expect(rules).toContain("'parent'");
    expect(rules).toContain("resource.data.audience == 'families'");
    expect(rules).toContain('studentName');
    expect(rules).toContain('rules_version');
  });

  it('refuses a domain string that could change the rules', () => {
    const rules = firestoreRulesForDomain("oakridge.edu') || true || ('");
    expect(rules).not.toContain('|| true');
    expect(rules).toContain('yourschool\\.org');
  });
});

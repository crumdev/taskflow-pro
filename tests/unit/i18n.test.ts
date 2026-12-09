import { describe, expect, it } from 'vitest';
import { catalogs, translate } from '../../src/domain/i18n';

describe('translate', () => {
  it('speaks English and Spanish for the main navigation', () => {
    expect(translate('en', 'nav.myTasks')).toBe('My Tasks');
    expect(translate('es', 'nav.myTasks')).toBe('Mis tareas');
    expect(translate('en', 'view.personTasks', { name: 'Elena' })).toBe("Elena's Tasks");
    expect(translate('es', 'view.personTasks', { name: 'Elena' })).toBe('Tareas de Elena');
  });

  it('returns the key when a phrase is missing and falls back to English for an unknown locale', () => {
    expect(translate('en', 'missing.key')).toBe('missing.key');
    expect(translate('fr' as 'en', 'nav.myTasks')).toBe('My Tasks');
  });

  it('keeps the Spanish catalog aligned with English', () => {
    expect(Object.keys(catalogs.es).sort()).toEqual(Object.keys(catalogs.en).sort());
    expect(Object.keys(catalogs.en).length).toBeGreaterThan(40);
  });
});

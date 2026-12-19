import { describe, expect, it } from 'vitest';
import { STORAGE_KEYS, createSafeStorage } from '../../src/domain/storage';

function memoryStore() {
  const data = new Map<string, string>();
  return {
    data,
    getItem(key: string) {
      return data.has(key) ? data.get(key)! : null;
    },
    setItem(key: string, value: string) {
      data.set(key, value);
    },
    removeItem(key: string) {
      data.delete(key);
    },
  };
}

function blockedStore() {
  const deny = () => {
    throw new DOMException('The operation is insecure.', 'SecurityError');
  };
  return { getItem: deny, setItem: deny, removeItem: deny };
}

describe('createSafeStorage', () => {
  it('round-trips values', () => {
    const store = memoryStore();
    const storage = createSafeStorage(store);
    expect(storage.set(STORAGE_KEYS.THEME, 'dark')).toBe(true);
    expect(storage.get(STORAGE_KEYS.THEME, null)).toBe('dark');
    storage.remove(STORAGE_KEYS.THEME);
    expect(storage.get(STORAGE_KEYS.THEME, 'light')).toBe('light');
  });

  it('returns the fallback when a key is missing', () => {
    const storage = createSafeStorage(memoryStore());
    expect(storage.get('missing', 'seed')).toBe('seed');
  });

  it('does not throw when storage access is blocked', () => {
    const storage = createSafeStorage(blockedStore());
    expect(() => storage.get(STORAGE_KEYS.TASKS, null)).not.toThrow();
    expect(storage.get(STORAGE_KEYS.TASKS, '[]')).toBe('[]');
    expect(() => storage.set(STORAGE_KEYS.TASKS, '[]')).not.toThrow();
    expect(storage.set(STORAGE_KEYS.TASKS, '[]')).toBe(false);
    expect(() => storage.remove(STORAGE_KEYS.TASKS)).not.toThrow();
  });

  it('treats a missing store as blocked', () => {
    const storage = createSafeStorage(null);
    expect(storage.get('k', 'fallback')).toBe('fallback');
    expect(storage.set('k', 'v')).toBe(false);
  });
});

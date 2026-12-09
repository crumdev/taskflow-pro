export const STORAGE_KEYS = {
  TASKS: 'taskflow_school_tasks_v2',
  PROJECTS: 'taskflow_school_projects_v2',
  MEMBERS: 'taskflow_school_members_v2',
  CUSTOM_FB_CONFIG: 'taskflow_school_fb_config_v2',
  ALLOWED_DOMAIN: 'taskflow_school_allowed_domain_v2',
  WORKSPACE_ID: 'taskflow_school_workspace_id_v2',
  THEME: 'taskflow_pro_theme_v1',
  VIEW_MODE: 'taskflow_pro_view_mode_v1',
  LOCALE: 'taskflow_pro_locale_v1',
  ONBOARDING: 'taskflow_onboarding_dismissed_v1',
} as const;

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface SafeStorage {
  get(key: string, fallback?: string | null): string | null;
  set(key: string, value: string): boolean;
  remove(key: string): void;
}

/**
 * localStorage throws SecurityError in some iframes and locked-down browsers.
 * Callers keep working with in-memory data when that happens.
 */
export function createSafeStorage(store: KeyValueStore | null | undefined): SafeStorage {
  return {
    get(key, fallback = null) {
      if (!store) return fallback;
      try {
        const value = store.getItem(key);
        return value !== null && value !== undefined ? value : fallback;
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      if (!store) return false;
      try {
        store.setItem(key, value);
        return true;
      } catch {
        return false;
      }
    },
    remove(key) {
      if (!store) return;
      try {
        store.removeItem(key);
      } catch {
        // Storage is blocked; the in-memory copy remains the source of truth.
      }
    },
  };
}

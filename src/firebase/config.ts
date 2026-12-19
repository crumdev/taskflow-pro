import { SAMPLE_API_KEY, type FirebaseConfig } from './client';

export const DEFAULT_WORKSPACE_ID = 'default-school';

export type FirebaseConfigSource = 'local' | 'init' | 'baked' | 'none';

export interface ResolvedFirebaseConfig {
  config: FirebaseConfig | null;
  source: FirebaseConfigSource;
}

interface InitResponse {
  ok: boolean;
  json: () => Promise<unknown>;
}

/** Firebase Hosting always serves init.json from the origin root, not a project subpath. */
export function firebaseInitUrl(pageUrl: string): string {
  return `${new URL(pageUrl).origin}/__/firebase/init.json`;
}

export function parseFirebaseConfig(value: unknown): FirebaseConfig | null {
  let parsed: unknown = value;
  if (typeof value === 'string') {
    const raw = value.trim();
    if (!raw) return null;
    try {
      parsed = JSON.parse(raw) as unknown;
    } catch {
      return null;
    }
  }
  if (!parsed || typeof parsed !== 'object') return null;
  const record = parsed as Record<string, unknown>;
  if (typeof record.apiKey !== 'string' || !record.apiKey) return null;
  if (typeof record.projectId !== 'string' || !record.projectId) return null;
  if (record.apiKey === SAMPLE_API_KEY) return null;

  const config: FirebaseConfig = {
    apiKey: record.apiKey,
    projectId: record.projectId,
  };
  if (typeof record.authDomain === 'string' && record.authDomain) config.authDomain = record.authDomain;
  if (typeof record.storageBucket === 'string' && record.storageBucket) config.storageBucket = record.storageBucket;
  if (typeof record.messagingSenderId === 'string' && record.messagingSenderId) {
    config.messagingSenderId = record.messagingSenderId;
  }
  if (typeof record.appId === 'string' && record.appId) config.appId = record.appId;
  if (typeof record.authEmulator === 'string' && record.authEmulator) config.authEmulator = record.authEmulator;
  if (typeof record.firestoreEmulatorHost === 'string' && record.firestoreEmulatorHost) {
    config.firestoreEmulatorHost = record.firestoreEmulatorHost;
  }
  if (typeof record.firestoreEmulatorPort === 'number') config.firestoreEmulatorPort = record.firestoreEmulatorPort;
  return config;
}

export function resolveWorkspaceId(value: string | null | undefined): string {
  const trimmed = (value || '').trim();
  return trimmed || DEFAULT_WORKSPACE_ID;
}

/**
 * Pasted local config wins so a school can override a host.
 * Hosting init.json comes next because it is the live project on that site.
 * A build-time config covers hosts that do not serve init.json.
 */
export async function resolveFirebaseConfig(input: {
  localRaw: string | null;
  bakedRaw: string | undefined;
  pageUrl: string;
  fetchInit: (url: string) => Promise<InitResponse | null>;
}): Promise<ResolvedFirebaseConfig> {
  const local = parseFirebaseConfig(input.localRaw);
  if (local) return { config: local, source: 'local' };

  try {
    const response = await input.fetchInit(firebaseInitUrl(input.pageUrl));
    if (response?.ok) {
      const hosted = parseFirebaseConfig(await response.json());
      if (hosted) return { config: hosted, source: 'init' };
    }
  } catch {
    // Missing init.json or an offline first visit falls through to the baked config.
  }

  const baked = parseFirebaseConfig(input.bakedRaw);
  if (baked) return { config: baked, source: 'baked' };
  return { config: null, source: 'none' };
}

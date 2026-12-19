import { initialMemberRole } from '../domain/roles';
import type { Member, Project, Task } from '../domain/types';

export interface FirebaseConfig {
  apiKey: string;
  authDomain?: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  authEmulator?: string;
  firestoreEmulatorHost?: string;
  firestoreEmulatorPort?: number;
}

export const SAMPLE_API_KEY = 'AIzaSyYourApiKeyHere';

export function sampleFirebaseConfig(): FirebaseConfig {
  return {
    apiKey: SAMPLE_API_KEY,
    authDomain: 'your-school-workspace.firebaseapp.com',
    projectId: 'your-school-workspace',
    storageBucket: 'your-school-workspace.appspot.com',
    messagingSenderId: '123456789012',
    appId: '1:123456789012:web:abcdef123456',
  };
}

type FirebaseModules = Record<string, (...args: never[]) => unknown> & Record<string, unknown>;

async function loadSdk(): Promise<FirebaseModules | null> {
  try {
    const [appMod, authMod, fsMod] = await Promise.all([
      import(/* @vite-ignore */ 'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js'),
      import(/* @vite-ignore */ 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js'),
      import(/* @vite-ignore */ 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js'),
    ]);
    return { ...appMod, ...authMod, ...fsMod } as FirebaseModules;
  } catch (error) {
    console.warn('Firebase SDK unreachable. Staying in local mode.', error);
    return null;
  }
}

export interface CloudHandles {
  sdk: FirebaseModules;
  auth: unknown;
  db: unknown;
}

/** Open Firestore with on-device persistence so a signed-in tab keeps working through a short outage. */
export async function connectFirebase(config: FirebaseConfig): Promise<CloudHandles | null> {
  const sdk = await loadSdk();
  if (!sdk) return null;
  const getApps = sdk.getApps as () => { name: string }[];
  const deleteApp = sdk.deleteApp as (app: unknown) => Promise<void>;
  for (const existing of getApps()) {
    await deleteApp(existing);
  }
  const app = (sdk.initializeApp as (cfg: FirebaseConfig) => unknown)(config);
  const auth = (sdk.getAuth as (app: unknown) => unknown)(app);
  const usingEmulator = Boolean(config.authEmulator || config.firestoreEmulatorHost);
  let db: unknown;
  if (usingEmulator) {
    db = (sdk.getFirestore as (app: unknown) => unknown)(app);
  } else {
    try {
      const cache = (sdk.persistentLocalCache as (opts: unknown) => unknown)({
        tabManager: (sdk.persistentMultipleTabManager as () => unknown)(),
      });
      db = (sdk.initializeFirestore as (app: unknown, opts: unknown) => unknown)(app, { localCache: cache });
    } catch (error) {
      console.warn('Firestore offline persistence is unavailable in this browser.', error);
      db = (sdk.getFirestore as (app: unknown) => unknown)(app);
    }
  }
  if (config.authEmulator) {
    (sdk.connectAuthEmulator as (auth: unknown, url: string, opts: { disableWarnings: boolean }) => void)(
      auth,
      config.authEmulator,
      { disableWarnings: true },
    );
  }
  if (config.firestoreEmulatorHost) {
    (sdk.connectFirestoreEmulator as (db: unknown, host: string, port: number) => void)(
      db,
      config.firestoreEmulatorHost,
      config.firestoreEmulatorPort || 8080,
    );
  }
  return { sdk, auth, db };
}

export function configUsesEmulator(config: FirebaseConfig): boolean {
  return Boolean(config.authEmulator || config.firestoreEmulatorHost);
}

export function normalizeDomain(value: string): string {
  return value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^@/, '').replace(/\/.*$/, '');
}

export function emailAllowed(email: string, domain: string): boolean {
  if (!domain) return true;
  return email.toLowerCase().endsWith(`@${domain}`);
}

export function roleForNewMember(uid: string, adminUids: string[]): Member['role'] {
  return initialMemberRole(uid, adminUids);
}

export type CloudCollections = {
  projects: Project[];
  tasks: Task[];
  members: Member[];
};

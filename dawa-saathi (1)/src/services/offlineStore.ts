import { createDemoWeeklyLogs, DEMO_MEDICINES } from '../data/demoData';
import { ChatMessage, DoseLog, FamilyAlert, Medicine, SupportedLanguage } from '../types';

export interface PersistedAppState {
  language: SupportedLanguage;
  languageSelected: boolean;
  medicines: Medicine[];
  doseLogs: DoseLog[];
  familyAlerts: FamilyAlert[];
  messages: ChatMessage[];
}

const DB_NAME = 'dawa_saathi_offline_db';
const DB_VERSION = 1;
const STORE_NAME = 'app_state';
const STATE_KEY = 'primary';
const LS_FALLBACK_KEY = 'dawa_saathi_offline_state_v1';

export function getDefaultState(): PersistedAppState {
  return {
    language: 'hi',
    languageSelected: false,
    medicines: DEMO_MEDICINES,
    doseLogs: createDemoWeeklyLogs(),
    familyAlerts: [],
    messages: [],
  };
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function loadOfflineState(): Promise<PersistedAppState> {
  const defaults = getDefaultState();
  try {
    const db = await openDB();
    const result = await new Promise<PersistedAppState | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(STATE_KEY);
      req.onsuccess = () => resolve(req.result as PersistedAppState | undefined);
      req.onerror = () => reject(req.error);
    });
    if (result && Array.isArray(result.medicines) && result.medicines.length > 0) {
      return { ...defaults, ...result, messages: [] };
    }
  } catch {
    // Fall back to localStorage
  }

  try {
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedAppState>;
      if (parsed && Array.isArray(parsed.medicines) && parsed.medicines.length > 0) {
        return { ...defaults, ...parsed, messages: [] };
      }
    }
  } catch {
    // Ignore parse errors
  }

  return defaults;
}

export async function saveOfflineState(state: PersistedAppState): Promise<void> {
  try {
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues
  }

  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(state, STATE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Ignore IndexedDB write failures if localStorage succeeded
  }
}

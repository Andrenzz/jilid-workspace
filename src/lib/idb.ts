import type { Sheet } from '../types/workspace';

const DB_NAME = 'jilid_workspace_db';
const DB_VERSION = 1;
const STORE_SHEETS = 'sheets';
const STORE_KV = 'kv';
const LS_SHEETS_KEY = 'jilid_fallback_sheets_v1';
const LS_KV_PREFIX = 'jilid_fallback_kv_v1:';

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  if (typeof indexedDB === 'undefined') {
    dbPromise = Promise.resolve(null);
    return dbPromise;
  }

  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_SHEETS)) {
          db.createObjectStore(STORE_SHEETS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_KV)) {
          db.createObjectStore(STORE_KV);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function readFallbackSheets(): Sheet[] {
  try {
    const raw = localStorage.getItem(LS_SHEETS_KEY);
    return raw ? (JSON.parse(raw) as Sheet[]) : [];
  } catch {
    return [];
  }
}

function writeFallbackSheets(sheets: Sheet[]): void {
  try {
    localStorage.setItem(LS_SHEETS_KEY, JSON.stringify(sheets));
  } catch {
    // Storage quota exceeded; ignore silently to keep UI interactive.
  }
}

export async function getAllSheets(): Promise<Sheet[]> {
  const db = await openDb();
  if (!db) return readFallbackSheets();

  return new Promise((resolve) => {
    const tx = db.transaction(STORE_SHEETS, 'readonly');
    const store = tx.objectStore(STORE_SHEETS);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as Sheet[]) || []);
    req.onerror = () => resolve(readFallbackSheets());
  });
}

export async function putSheet(sheet: Sheet): Promise<void> {
  const db = await openDb();
  if (!db) {
    const list = readFallbackSheets().filter((item) => item.id !== sheet.id);
    list.push(sheet);
    writeFallbackSheets(list);
    return;
  }

  return new Promise((resolve) => {
    const tx = db.transaction(STORE_SHEETS, 'readwrite');
    tx.objectStore(STORE_SHEETS).put(sheet);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export async function putManySheets(sheets: Sheet[]): Promise<void> {
  if (sheets.length === 0) return;
  const db = await openDb();
  if (!db) {
    const map = new Map(readFallbackSheets().map((item) => [item.id, item]));
    for (const s of sheets) map.set(s.id, s);
    writeFallbackSheets(Array.from(map.values()));
    return;
  }

  return new Promise((resolve) => {
    const tx = db.transaction(STORE_SHEETS, 'readwrite');
    const store = tx.objectStore(STORE_SHEETS);
    for (const s of sheets) store.put(s);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export async function deleteSheetRecord(id: string): Promise<void> {
  const db = await openDb();
  if (!db) {
    writeFallbackSheets(readFallbackSheets().filter((item) => item.id !== id));
    return;
  }

  return new Promise((resolve) => {
    const tx = db.transaction(STORE_SHEETS, 'readwrite');
    tx.objectStore(STORE_SHEETS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export async function getKv<T>(key: string, fallback: T): Promise<T> {
  const db = await openDb();
  if (!db) {
    try {
      const raw = localStorage.getItem(LS_KV_PREFIX + key);
      return raw !== null ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  }

  return new Promise((resolve) => {
    const tx = db.transaction(STORE_KV, 'readonly');
    const req = tx.objectStore(STORE_KV).get(key);
    req.onsuccess = () => resolve(req.result !== undefined ? (req.result as T) : fallback);
    req.onerror = () => resolve(fallback);
  });
}

export async function setKv<T>(key: string, value: T): Promise<void> {
  const db = await openDb();
  if (!db) {
    try {
      localStorage.setItem(LS_KV_PREFIX + key, JSON.stringify(value));
    } catch {
      // Ignore quota errors.
    }
    return;
  }

  return new Promise((resolve) => {
    const tx = db.transaction(STORE_KV, 'readwrite');
    tx.objectStore(STORE_KV).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

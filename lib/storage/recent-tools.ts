'use client';

const DB_NAME = 'filenexa-local-db';
const DB_VERSION = 1;
const STORE_NAME = 'recent_tools';
const FALLBACK_KEY = 'filenexa_recent_tools';

export interface RecentToolEntry {
  slug: string;
  usedAt: number;
  count: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'slug' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function recordRecentTool(slug: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(slug);
      getReq.onsuccess = () => {
        const existing = getReq.result as RecentToolEntry | undefined;
        const entry: RecentToolEntry = {
          slug,
          usedAt: Date.now(),
          count: (existing?.count ?? 0) + 1,
        };
        store.put(entry);
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    try {
      const raw = localStorage.getItem(FALLBACK_KEY);
      const list: RecentToolEntry[] = raw ? JSON.parse(raw) : [];
      const existing = list.find((item) => item.slug === slug);
      const updated = [
        { slug, usedAt: Date.now(), count: (existing?.count ?? 0) + 1 },
        ...list.filter((item) => item.slug !== slug),
      ].slice(0, 20);
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota errors
    }
  }
}

export async function getRecentTools(limit = 12): Promise<RecentToolEntry[]> {
  try {
    const db = await openDb();
    const items = await new Promise<RecentToolEntry[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as RecentToolEntry[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return items.sort((a, b) => b.usedAt - a.usedAt).slice(0, limit);
  } catch {
    try {
      const raw = localStorage.getItem(FALLBACK_KEY);
      const list: RecentToolEntry[] = raw ? JSON.parse(raw) : [];
      return list.sort((a, b) => b.usedAt - a.usedAt).slice(0, limit);
    } catch {
      return [];
    }
  }
}

export async function clearRecentTools(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
  try {
    localStorage.removeItem(FALLBACK_KEY);
  } catch {
    // Ignore
  }
}

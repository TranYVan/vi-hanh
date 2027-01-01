import { openDB, type IDBPDatabase } from 'idb';

/** Dữ liệu nằm trên máy người dùng. Nếu trình duyệt chặn IndexedDB thì giữ tạm trong bộ nhớ. */
export type StoreName = 'places' | 'trips' | 'tracks' | 'kv' | 'cache';
let p: Promise<IDBPDatabase | null> | undefined;
const mem = new Map<string, any>();
export let volatile = false;

// openDB ném lỗi ngay, không qua Promise, khi trình duyệt chặn hẳn IndexedDB
const open = async () => openDB('vihanh', 1, {
  upgrade(d) {
    for (const s of ['places', 'trips', 'tracks']) d.createObjectStore(s, { keyPath: 'id' });
    d.createObjectStore('kv'); d.createObjectStore('cache');
  },
});
const db = () => (p ??= open().catch(() => { volatile = true; return null; }));

/** Xin trình duyệt đừng tự xoá dữ liệu khi máy gần đầy. */
let persistence: Promise<boolean> | undefined;
const requestPersistence = () => { persistence ??= navigator.storage?.persist?.().catch(() => false); };

export async function all<T>(s: StoreName): Promise<T[]> { return (await (await db())?.getAll(s)) ?? []; }
export async function put(s: StoreName, v: any) { await (await db())?.put(s, v); requestPersistence(); }
/** Ghi tất cả hoặc không ghi gì. */
export async function putAll(items: Partial<Record<StoreName, any[]>>) {
  const d = await db();
  if (!d) return;
  const stores = Object.keys(items) as StoreName[], t = d.transaction(stores, 'readwrite');
  await Promise.all([...stores.flatMap(s => items[s]!.map(v => t.objectStore(s).put(v))), t.done]);
  requestPersistence();
}
export async function del(s: StoreName, id: string) { await (await db())?.delete(s, id); }
export async function kvGet<T>(k: string): Promise<T | undefined> { const d = await db(); return d ? d.get('kv', k) : mem.get(k); }
export async function kvPut(k: string, v: any) { const d = await db(); if (d) await d.put('kv', v, k); else mem.set(k, v); }
export async function kvDel(k: string) { const d = await db(); if (d) await d.delete('kv', k); else mem.delete(k); }
export async function cacheGet<T>(k: string): Promise<{ t: number; v: T } | undefined> { const d = await db(); return d ? d.get('cache', k) : mem.get('c/' + k); }
export async function cachePut(k: string, v: any) {
  const d = await db(), e = { t: Date.now(), v };
  if (d) await d.put('cache', e, k).catch(() => {}); else mem.set('c/' + k, e);
}

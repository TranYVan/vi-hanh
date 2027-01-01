import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { cacheGet, cachePut } from './db';

/**
 * Gọi dịch vụ ngoài. Trên điện thoại dùng HTTP của hệ điều hành: Android bóp fetch() của
 * WebView sau 5 phút chạy nền, đúng lúc đang cần dữ liệu đường.
 */
export async function json(url: string, body?: string, ms = 25000): Promise<any> {
  if (Capacitor.isNativePlatform()) {
    const r = await CapacitorHttp.request({
      url, method: body ? 'POST' : 'GET', data: body, connectTimeout: ms, readTimeout: ms,
      headers: { 'User-Agent': 'ViHanh/0.1', ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) },
    });
    if (r.status >= 400) throw new Error('HTTP ' + r.status);
    return typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
  }
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, body ? { method: 'POST', body, signal: c.signal, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } } : { signal: c.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

const inflight = new Map<string, Promise<any>>();
/** Lấy qua cache trên máy; mất sóng thì dùng bản cũ. */
export function cached<T>(key: string, days: number, get: () => Promise<T>): Promise<T> {
  const run = inflight.get(key) ?? (async () => {
    const hit = await cacheGet<T>(key);
    if (hit && Date.now() - hit.t < days * 864e5) return hit.v;
    try { const v = await get(); await cachePut(key, v); return v; }
    catch (e) { if (hit) return hit.v; throw e; }
  })().finally(() => inflight.delete(key));
  inflight.set(key, run);
  return run;
}

import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { cacheGet, cachePut } from './db';

const USER_AGENT = 'ViHanh/0.1';

/**
 * Gọi dịch vụ ngoài. Trên điện thoại dùng HTTP của hệ điều hành: Android bóp fetch() của
 * WebView sau 5 phút chạy nền, đúng lúc đang cần dữ liệu đường.
 */
export async function json(url: string, body?: string, ms = 25000): Promise<any> {
  if (Capacitor.isNativePlatform()) {
    const r = await CapacitorHttp.request({
      url, method: body ? 'POST' : 'GET', data: body, connectTimeout: ms, readTimeout: ms,
      headers: { 'User-Agent': USER_AGENT, ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) },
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

/** Địa chỉ mà link chuyển hướng tới, hoặc null nếu link hỏng. Chỉ chạy trong app điện thoại, vì trình duyệt không cho đọc đích chuyển hướng. */
export async function redirectTarget(url: string, ms = 15000): Promise<string | null> {
  const r = await CapacitorHttp.get({
    url, disableRedirects: true, connectTimeout: ms, readTimeout: ms,
    // Với User-Agent của trình duyệt máy tính, Google trả về một trang web thay vì chuyển hướng.
    headers: { 'User-Agent': USER_AGENT },
  });
  if (r.status < 300 || r.status >= 400) return null;
  return Object.entries(r.headers).find(([name]) => name.toLowerCase() === 'location')?.[1] ?? null;
}

/** Nội dung một trang web, hoặc null nếu máy chủ từ chối. Chỉ chạy trong app điện thoại, vì trình duyệt chặn đọc trang của tên miền khác. */
export async function pageText(url: string, ms = 15000): Promise<string | null> {
  const r = await CapacitorHttp.get({ url, responseType: 'text', connectTimeout: ms, readTimeout: ms, headers: { 'User-Agent': USER_AGENT } });
  return r.status < 400 ? String(r.data) : null;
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

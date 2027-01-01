import type { LngLat } from './types';

/** Điểm bất kỳ có kinh độ ở [0], vĩ độ ở [1] (LngLat hoặc điểm GPS). */
export interface Pt { readonly 0: number; readonly 1: number }

const R = 6371008.8, D = Math.PI / 180;

/** Khoảng cách theo mét. */
export function dist(a: Pt, b: Pt): number {
  const dLat = (b[1] - a[1]) * D, dLng = (b[0] - a[0]) * D;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * D) * Math.cos(b[1] * D) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
export function bearing(a: Pt, b: Pt): number {
  const y = Math.sin((b[0] - a[0]) * D) * Math.cos(b[1] * D);
  const x = Math.cos(a[1] * D) * Math.sin(b[1] * D) - Math.sin(a[1] * D) * Math.cos(b[1] * D) * Math.cos((b[0] - a[0]) * D);
  return (Math.atan2(y, x) / D + 360) % 360;
}
/** Góc lệch nhỏ nhất giữa hai hướng, 0–180. */
export const angleDiff = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

export function lineKm(c: Pt[]): number {
  let m = 0;
  for (let i = 1; i < c.length; i++) m += dist(c[i - 1], c[i]);
  return m / 1000;
}
/** Khoảng cách (m) từ p tới đoạn ab, xấp xỉ phẳng — đủ chính xác trong vài km. */
export function segDist(p: LngLat, a: LngLat, b: LngLat): number {
  const kx = 111320 * Math.cos(p[1] * D), ky = 110574;
  const ax = (a[0] - p[0]) * kx, ay = (a[1] - p[1]) * ky, bx = (b[0] - p[0]) * kx, by = (b[1] - p[1]) * ky;
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0;
  return Math.hypot(ax + t * dx, ay + t * dy);
}
export function inRing(p: LngLat, ring: LngLat[]): boolean {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
/** 0 nếu nằm trong vùng, ngược lại là khoảng cách tới mép (m). */
export function ringDist(p: LngLat, ring: LngLat[]): number {
  if (inRing(p, ring)) return 0;
  let m = Infinity;
  for (let i = 1; i < ring.length; i++) m = Math.min(m, segDist(p, ring[i - 1], ring[i]));
  return m;
}
export function bbox(c: Pt[]): [number, number, number, number] {
  const b: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of c) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); }
  return b;
}
export function decodePolyline(s: string, precision = 6): LngLat[] {
  const out: LngLat[] = [], f = 10 ** precision;
  let i = 0, lat = 0, lng = 0;
  const next = () => {
    let r = 0, sh = 0, b: number;
    do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32);
    return r & 1 ? ~(r >> 1) : r >> 1;
  };
  while (i < s.length) { lat += next(); lng += next(); out.push([lng / f, lat / f]); }
  return out;
}
/** Vòng tròn bán kính km để vẽ radar. */
export function circle(c: LngLat, km: number, n = 72): LngLat[] {
  const out: LngLat[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * 2 * Math.PI;
    out.push([c[0] + (km / (111.32 * Math.cos(c[1] * D))) * Math.sin(a), c[1] + (km / 110.574) * Math.cos(a)]);
  }
  return out;
}
/** Cộng dồn quãng đường (bỏ qua chỗ đứt đoạn), và nội suy điểm ở mét thứ m. */
export function measure(c: Pt[], breaks: number[] = []): number[] {
  const m = [0], skipped = new Set(breaks);
  for (let i = 1; i < c.length; i++) m.push(m[i - 1] + (skipped.has(i) ? 0 : dist(c[i - 1], c[i])));
  return m;
}
export function along(c: Pt[], m: number[], at: number): { p: LngLat; i: number } {
  let lo = 0, hi = m.length - 1;
  while (lo < hi - 1) { const k = (lo + hi) >> 1; if (m[k] <= at) lo = k; else hi = k; }
  const t = m[hi] > m[lo] ? Math.max(0, Math.min(1, (at - m[lo]) / (m[hi] - m[lo]))) : 0;
  return { p: [c[lo][0] + (c[hi][0] - c[lo][0]) * t, c[lo][1] + (c[hi][1] - c[lo][1]) * t], i: lo };
}
export const fmtKm = (km: number) => km < 1 ? `${Math.round(km * 1000)} m` : `${km.toLocaleString('vi-VN', { maximumFractionDigits: km < 100 ? 1 : 0 })} km`;
export function fmtMin(min: number): string {
  const m = Math.round(min), h = Math.floor(m / 60);
  return h ? `${h} giờ${m % 60 ? ` ${m % 60} phút` : ''}` : `${m} phút`;
}
/** Đọc toạ độ dạng "22.82, 104.98". */
export function parseCoord(q: string): LngLat | null {
  const m = q.trim().match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (!m) return null;
  const lat = +m[1], lng = +m[2];
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? [lng, lat] : null;
}

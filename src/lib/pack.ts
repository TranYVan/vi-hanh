import type { Cat, Leg, LngLat, Poi, Provider, Road } from './types';
import { dist } from './geo';
import { RoadIndex } from './roads';

/**
 * Gói dữ liệu ngoại tuyến (hiện có vùng Hà Giang), trích từ Overture Maps.
 * Tìm kiếm, radar, tìm đường và cảnh báo đều chạy trên máy, không cần mạng.
 */
// [nodeA, nodeB, cấp đường, một chiều, tốc độ, số hiệu, tên, km, [lng,lat,…]]
type Edge = [number, number, number, number, number, string, string, number, number[]];
export interface Pack {
  bbox: number[]; release: string; nodes: LngLat[]; edges: Edge[]; lanes: number[][];
  pois: [Cat, string, number, number, string, string][]; zones: LngLat[][]; water: LngLat[][]; rivers: LngLat[][];
  towns: [string, number, number, string][];
}
export const CLS = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential'];
const KMH = [0, 42, 38, 34, 28, 20, 15];
export const pairs = (f: number[]): LngLat[] => { const o: LngLat[] = []; for (let i = 0; i < f.length; i += 2) o.push([f[i], f[i + 1]]); return o; };
export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();

export function packProvider(P: Pack): Provider {
  const pois: (Poi & { f: string })[] = P.pois.map((p, i) => ({ id: 'k' + i, cat: p[0], name: p[1], lng: p[2], lat: p[3], detail: p[5] || undefined, score: p[5] ? 2 : 1, f: fold(p[1] + ' ' + p[5]) }));
  const towns = P.towns.map((t, i) => ({ id: 't' + i, name: t[0], lng: t[1], lat: t[2], detail: 'Hà Giang', f: fold(t[0]), big: t[3] === 'city' ? 2 : t[3] === 'town' ? 1 : 0 }));
  let idx: RoadIndex | undefined, adj: [number, number][][] | undefined;
  const cost = (e: Edge) => e[7] / KMH[e[2]];

  function snap(p: LngLat) {
    let bi = -1, bv = 0, bd = Infinity;
    const kx = Math.cos(p[1] * Math.PI / 180);
    P.edges.forEach((e, i) => {
      if (!e[2]) return;
      const g = e[8];
      for (let k = 0; k < g.length; k += 2) { const d = ((g[k] - p[0]) * kx) ** 2 + (g[k + 1] - p[1]) ** 2; if (d < bd) { bd = d; bi = i; bv = k / 2; } }
    });
    return { e: bi, v: bv, m: Math.sqrt(bd) * 111000 };
  }
  function route(a: LngLat, b: LngLat): Leg {
    if (!adj) {
      adj = P.nodes.map(() => []);
      P.edges.forEach((e, i) => { if (!e[2]) return; adj![e[0]].push([e[1], i]); if (!e[3]) adj![e[1]].push([e[0], i]); });
    }
    const s = snap(a), t = snap(b);
    if (s.m > 3000 || t.m > 3000) throw new Error('Ngoài vùng dữ liệu Hà Giang');
    const g = (i: number) => pairs(P.edges[i][8]);
    if (s.e === t.e) {
      const c = g(s.e), part = s.v <= t.v ? c.slice(s.v, t.v + 1) : c.slice(t.v, s.v + 1).reverse();
      const km = lenKm(part); return { mode: 'road', coords: part.length > 1 ? part : [a, b], km, min: km / KMH[P.edges[s.e][2]] * 60 };
    }
    const N = P.nodes.length, D = new Float64Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), via = new Int32Array(N).fill(-1);
    const h: [number, number][] = [];
    const up = (d: number, n: number) => { h.push([d, n]); let i = h.length - 1; while (i && h[(i - 1) >> 1][0] > h[i][0]) { const j = (i - 1) >> 1; [h[i], h[j]] = [h[j], h[i]]; i = j; } };
    const pop = () => { const r = h[0], l = h.pop()!; if (h.length) { h[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= h.length) break; if (c + 1 < h.length && h[c + 1][0] < h[c][0]) c++; if (h[c][0] >= h[i][0]) break; [h[i], h[c]] = [h[c], h[i]]; i = c; } } return r; };
    const E = P.edges[s.e], T = P.edges[t.e], cs = g(s.e), ct = g(t.e);
    const seed = (n: number, part: LngLat[]) => { const d = lenKm(part) / KMH[E[2]]; if (d < D[n]) { D[n] = d; up(d, n); } };
    seed(E[1], cs.slice(s.v)); if (!E[3]) seed(E[0], cs.slice(0, s.v + 1));
    const endA = lenKm(ct.slice(0, t.v + 1)) / KMH[T[2]], endB = T[3] ? Infinity : lenKm(ct.slice(t.v)) / KMH[T[2]];
    let best = Infinity, end = -1;
    while (h.length) {
      const [d, n] = pop();
      if (d > D[n]) continue;
      if (d >= best) break;
      if (n === T[0] && d + endA < best) { best = d + endA; end = n; }
      if (n === T[1] && d + endB < best) { best = d + endB; end = n; }
      for (const [m, i] of adj[n]) { const x = d + cost(P.edges[i]); if (x < D[m]) { D[m] = x; from[m] = n; via[m] = i; up(x, m); } }
    }
    if (end < 0) throw new Error('Không tìm thấy đường nối');
    const mid: LngLat[][] = [];
    let n = end;
    while (from[n] >= 0) { const i = via[n], c = g(i); mid.push(P.edges[i][1] === n ? c : c.reverse()); n = from[n]; }
    const head = n === E[1] ? cs.slice(s.v) : cs.slice(0, s.v + 1).reverse();
    const tail = end === T[0] ? ct.slice(0, t.v + 1) : ct.slice(t.v).reverse();
    const coords: LngLat[] = [];
    for (const part of [head, ...mid.reverse(), tail]) for (const p of part) { const l = coords[coords.length - 1]; if (!l || l[0] !== p[0] || l[1] !== p[1]) coords.push(p); }
    return { mode: 'road', coords, km: lenKm(coords), min: best * 60 };
  }
  return {
    name: 'pack',
    async search(q, near) {
      const w = fold(q).split(/\s+/).filter(Boolean);
      const hit = (f: string) => w.every(x => f.includes(x));
      const rank = (x: { f: string; lng: number; lat: number }, base: number) => base + (x.f.startsWith(w.join(' ')) ? 3 : 0) - dist(near, [x.lng, x.lat]) / 40000;
      return [...towns.filter(t => hit(t.f)).map(t => ({ t, s: rank(t, 2 + t.big * 2) })), ...pois.filter(p => hit(p.f)).map(t => ({ t, s: rank(t, 1) }))]
        .sort((a, b) => b.s - a.s).slice(0, 12).map(({ t }) => t as Poi);
    },
    async pois(at, km, cats) { return pois.filter(p => (cats.includes(p.cat!) || (p.cat === 'view' && cats.includes('photo'))) && dist(at, [p.lng, p.lat]) <= km * 1000); },
    async roads() {
      return idx ??= new RoadIndex(P.edges.map((e): Road => ({ coords: pairs(e[8]), cls: CLS[e[2]], speed: e[4] || undefined, dual: false, name: e[5] || e[6] || undefined })), P.zones);
    },
    async route(a, b) { return route(a, b); },
  };
}
function lenKm(c: LngLat[]) { let m = 0; for (let i = 1; i < c.length; i++) m += dist(c[i - 1], c[i]); return m / 1000; }

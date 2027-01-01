import type { Fix, LngLat, Road, Settings } from './types';
import { angleDiff, bbox, bearing, ringDist, segDist } from './geo';

const CELL = 0.01;
const key = (x: number, y: number) => x + ':' + y;

/** Chỉ mục lưới cho đường và vùng dân cư, để tra cứu mỗi giây mà không tốn pin. */
export class RoadIndex {
  private grid = new Map<string, { r: Road; i: number }[]>();
  private zgrid = new Map<string, LngLat[][]>();
  constructor(public roads: Road[], public zones: LngLat[][]) {
    for (const r of roads) for (let i = 1; i < r.coords.length; i++)
      this.cells(bbox([r.coords[i - 1], r.coords[i]]), k => push(this.grid, k, { r, i }));
    for (const z of zones) this.cells(bbox(z), k => push(this.zgrid, k, z));
  }
  private cells(b: number[], f: (k: string) => void) {
    // nới 50 m để điểm sát mép ô vẫn tìm thấy đường bên cạnh
    const e = 0.0005;
    for (let x = Math.floor((b[0] - e) / CELL); x <= Math.floor((b[2] + e) / CELL); x++)
      for (let y = Math.floor((b[1] - e) / CELL); y <= Math.floor((b[3] + e) / CELL); y++) f(key(x, y));
  }
  private at(p: LngLat) { return key(Math.floor(p[0] / CELL), Math.floor(p[1] / CELL)); }

  /** Đường khớp nhất với vị trí và hướng chạy; null nếu không có đường nào đủ gần. */
  match(p: LngLat, heading: number | null, acc = 15): Road | null {
    const max = Math.min(45, 20 + acc);
    let best: Road | null = null, bs = Infinity;
    for (const { r, i } of this.grid.get(this.at(p)) ?? []) {
      const a = r.coords[i - 1], b = r.coords[i], d = segDist(p, a, b);
      if (d > max) continue;
      let s = d;
      if (heading != null) { const g = angleDiff(heading, bearing(a, b)); s += Math.min(g, 180 - g) * 0.5; }
      if (s < bs) { bs = s; best = r; }
    }
    return best;
  }
  /** Khoảng cách tới vùng dân cư gần nhất, tối đa vài trăm mét. */
  zoneDist(p: LngLat): number {
    let m = Infinity;
    for (const z of this.zgrid.get(this.at(p)) ?? []) m = Math.min(m, ringDist(p, z));
    return m;
  }
}
function push<T>(m: Map<string, T[]>, k: string, v: T) { const a = m.get(k); if (a) a.push(v); else m.set(k, [v]); }

/**
 * Tốc độ tối đa theo Thông tư 38/2024/TT-BGTVT khi không có số liệu biển báo:
 * mô tô trong khu đông dân cư 60 (đường đôi / một chiều nhiều làn) hoặc 50; ngoài khu 70 hoặc 60.
 * Xe gắn máy (tới 50 cc) 40.
 */
export function legalLimit(urban: boolean, dual: boolean, vehicle: Settings['vehicle']): number {
  if (vehicle === 'moped') return 40;
  return urban ? (dual ? 60 : 50) : (dual ? 70 : 60);
}

export interface RoadState { urban: boolean; limit: number; source: 'sign' | 'law'; road?: string }
export type GuardEvent =
  | { type: 'enter' | 'leave'; state: RoadState }
  | { type: 'limit'; state: RoadState; from: number }
  | { type: 'over'; state: RoadState; speed: number };

/**
 * Theo dõi vị trí, phát sự kiện khi vào/ra khu dân cư hoặc đổi tốc độ tối đa.
 * Một thay đổi phải được xác nhận qua nhiều lần định vị để GPS nhiễu không gây báo nhầm.
 */
export class Guard {
  state: RoadState | null = null;
  private pend: { k: string; n: number; t: number } | null = null;
  private overN = 0; private lastOver = -Infinity;
  constructor(public vehicle: Settings['vehicle'] = 'moto') {}

  read(f: Fix, idx: RoadIndex): RoadState | null {
    const p: LngLat = [f.lng, f.lat], road = idx.match(p, f.heading, f.acc);
    const zd = idx.zoneDist(p);
    // vùng dân cư trên OSM thường vẽ sát mép đường; khi đã ở trong thì cần đi xa hơn mới coi là ra
    const urban = road?.urban ?? zd <= (this.state?.urban ? 60 : 25);
    if (!road && !urban && !this.state) return null;
    if (!road) return this.state ? { ...this.state, urban, limit: this.state.urban === urban ? this.state.limit : legalLimit(urban, false, this.vehicle), source: this.state.urban === urban ? this.state.source : 'law' } : { urban, limit: legalLimit(urban, false, this.vehicle), source: 'law' };
    const law = legalLimit(urban, road.dual, this.vehicle);
    // maxspeed trên 70 thường là mức cho ô tô, không áp cho xe máy
    if (road.speed && road.speed <= 70) return { urban, limit: this.vehicle === 'moped' ? Math.min(40, road.speed) : road.speed, source: 'sign', road: road.name };
    return { urban, limit: law, source: 'law', road: road.name };
  }

  update(f: Fix, idx: RoadIndex): GuardEvent[] {
    const out: GuardEvent[] = [], s = this.read(f, idx);
    if (!s) return out;
    if (!this.state) { this.state = s; if (s.urban) out.push({ type: 'enter', state: s }); return out; }
    if (s.urban !== this.state.urban || s.limit !== this.state.limit) {
      const k = s.urban + '/' + s.limit;
      if (this.pend?.k !== k) this.pend = { k, n: 0, t: f.t };
      this.pend.n++;
      if (this.pend.n >= 3 && f.t - this.pend.t >= 2000) {
        const from = this.state.limit, was = this.state.urban;
        this.state = s; this.pend = null; this.overN = 0;
        if (s.urban !== was) out.push({ type: s.urban ? 'enter' : 'leave', state: s });
        else out.push({ type: 'limit', state: s, from });
      }
    } else { this.pend = null; this.state = s; }
    const kmh = (f.speed ?? 0) * 3.6;
    this.overN = kmh > this.state.limit + 3 ? this.overN + 1 : 0;
    if (this.overN >= 3 && f.t - this.lastOver > 30000) { this.lastOver = f.t; out.push({ type: 'over', state: this.state, speed: Math.round(kmh) }); }
    return out;
  }
}

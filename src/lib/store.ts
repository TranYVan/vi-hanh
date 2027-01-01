import { useSyncExternalStore } from 'react';
import type { Fix, LngLat, Place, Poi, Provider, Settings, Stop, Track, Trip } from './types';
import { poiLabel } from './types';
import * as db from './db';
import { dist, fmtKm, type Pt } from './geo';
import { Guard, type RoadState } from './roads';
import { alertUser, simulate, watchGps } from './native';
import { appendFix, toTrack, type Rec } from './recording';
import { dropDuplicates, pickAnnouncement } from './radar';
import { missingFrom, readBackup } from './backup';

export type Tab = 'map' | 'trips' | 'places' | 'recap';
export type BaseMap = 'road' | 'terrain' | 'sat';
export interface Notice { id: number; kind: 'zone' | 'limit' | 'over' | 'radar' | 'info' | 'bad'; title: string; body?: string; at?: LngLat }

export interface State {
  ready: boolean; storageBlocked: boolean; tab: Tab; base: BaseMap; baseTry: number; three: boolean;
  places: Place[]; trips: Trip[]; tracks: Track[]; settings: Settings;
  editing: string | null; picking: boolean;
  sel: Poi | null; form: Partial<Place> | null; share: { title: string; trip?: Trip; track?: Track; place?: Place | Poi } | null;
  fix: Fix | null; follow: boolean; rec: Rec; road: RoadState | null; roadErr: boolean;
  radar: Poi[]; radarBusy: boolean; radarErr: string; radarOpen: boolean; radarAt: LngLat | null;
  notices: Notice[]; focusTrack: string | null; busy: Record<string, boolean>;
}
const DEF: Settings = { radarOn: true, radarKm: 3, radarCats: ['view', 'food', 'cafe'], zoneAlerts: true, voice: true, vehicle: 'moto' };
let S: State = {
  ready: false, storageBlocked: false, tab: 'map', base: 'road', baseTry: 0, three: false, places: [], trips: [], tracks: [], settings: DEF,
  editing: null, picking: false, sel: null, form: null, share: null, fix: null, follow: false,
  rec: { on: false, paused: false, sim: false, start: 0, pts: [], km: 0 }, road: null, roadErr: false,
  radar: [], radarBusy: false, radarErr: '', radarOpen: false, radarAt: null, notices: [], focusTrack: null, busy: {},
};
const subs = new Set<() => void>();
export const get = () => S;
export function set(p: Partial<State>) { S = { ...S, ...p }; subs.forEach(f => f()); }
export const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useApp = () => useSyncExternalStore(subscribe, get);
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export let provider: Provider;
export const setProvider = (p: Provider) => { provider = p; };
/** Bản đồ đăng ký hàm này để phần còn lại của app điều khiển camera. */
export const camera: { fly(p: LngLat, z?: number): void; fit(c: Pt[]): void; center(): LngLat; zoom(): number } = { fly() {}, fit() {}, center: () => [105, 23], zoom: () => 5 };

let nid = 0;
export function notify(n: Omit<Notice, 'id'>, ms = 6000) {
  const id = ++nid;
  set({ notices: [...S.notices.filter(x => x.kind !== n.kind || n.kind === 'radar').slice(-2), { ...n, id }] });
  setTimeout(() => set({ notices: S.notices.filter(x => x.id !== id) }), ms);
}

export async function boot(seed?: () => Promise<Pick<State, 'places' | 'trips' | 'tracks'>>) {
  const [places, trips, tracks, st, live] = await Promise.all([db.all<Place>('places'), db.all<Trip>('trips'), db.all<Track>('tracks'), db.kvGet<Settings>('settings'), db.kvGet<Rec>('live')]);
  set({ places, trips, tracks, settings: { ...DEF, ...st }, storageBlocked: db.volatile });
  if (seed && !(await db.kvGet('seeded'))) {
    const s = await seed();
    set(s);
    for (const p of s.places) await db.put('places', p);
    for (const t of s.trips) await db.put('trips', t);
    for (const t of s.tracks) await db.put('tracks', t);
    await db.kvPut('seeded', 1);
  }
  if (live && live.pts.length > 1) { set({ rec: { ...live, on: true, paused: true } }); notify({ kind: 'info', title: 'Còn một hành trình chưa lưu', body: 'Bấm Tiếp tục để ghi tiếp, hoặc Kết thúc để lưu lại.' }, 12000); }
  set({ ready: true });
}

/* ---------- Lưu trữ ---------- */
const warnNotSaved = () => notify({ kind: 'bad', title: 'Chưa lưu được vào máy', body: 'Máy có thể đã đầy. Mở Cài đặt để xuất bản sao lưu, rồi giải phóng bộ nhớ.' }, 12000);
async function persist(store: 'places' | 'trips' | 'tracks', value: unknown) { try { await db.put(store, value); } catch { warnNotSaved(); } }

/** Trả về số mục đã thêm. Ném lỗi kèm lời giải thích nếu file không hợp lệ. */
export async function importBackup(text: string): Promise<number> {
  const backup = readBackup(text);
  const added = { places: missingFrom(S.places, backup.places), trips: missingFrom(S.trips, backup.trips), tracks: missingFrom(S.tracks, backup.tracks) };
  try { await db.putAll(added); } catch { throw new Error('Máy không đủ chỗ để lưu bản sao lưu này.'); }
  set({ places: [...S.places, ...added.places], trips: [...S.trips, ...added.trips], tracks: [...S.tracks, ...added.tracks] });
  if (backup.settings && !(await db.kvGet('settings'))) await setSettings(backup.settings);
  return added.places.length + added.trips.length + added.tracks.length;
}

/* ---------- Địa điểm ---------- */
export async function savePlace(p: Place) { set({ places: [...S.places.filter(x => x.id !== p.id), p], form: null }); await persist('places', p); }
export async function removePlace(id: string) { set({ places: S.places.filter(p => p.id !== id), form: null }); await db.del('places', id); }

/* ---------- Chuyến đi ---------- */
const COLORS = ['#d7263d', '#1c5fa8', '#1f7a4d', '#7a3fb0', '#c96a00'];
export const tripKm = (t: Trip) => t.legs.reduce((s, l) => s + l.km, 0);
export const tripMin = (t: Trip) => t.legs.reduce((s, l) => s + l.min, 0);
export async function saveTrip(t: Trip) { set({ trips: S.trips.some(x => x.id === t.id) ? S.trips.map(x => x.id === t.id ? t : x) : [...S.trips, t] }); await persist('trips', t); }
export function newTrip() {
  const t: Trip = { id: uid(), name: 'Chuyến mới', color: COLORS[S.trips.length % COLORS.length], stops: [], legs: [], createdAt: Date.now() };
  set({ editing: t.id, picking: true, tab: 'trips', sel: null });
  return saveTrip(t);
}
export async function removeTrip(id: string) { set({ trips: S.trips.filter(t => t.id !== id), editing: null, picking: false }); await db.del('trips', id); }

const same = (a: Stop, b: Stop) => a.lng === b.lng && a.lat === b.lat;
const straight = (a: Stop, b: Stop, warn?: string) => { const km = dist([a.lng, a.lat], [b.lng, b.lat]) / 1000; return { mode: 'straight' as const, coords: [[a.lng, a.lat], [b.lng, b.lat]] as LngLat[], km, min: km / 30 * 60, warn }; };
/** Đổi danh sách điểm dừng và chỉ tính lại những chặng thật sự thay đổi. */
export async function setStops(id: string, stops: Stop[], force?: { leg: number; mode: 'road' | 'straight' }) {
  const t = S.trips.find(x => x.id === id);
  if (!t) return;
  const old = t.legs.map((l, i) => ({ l, a: t.stops[i], b: t.stops[i + 1] }));
  const need: number[] = [];
  const legs = stops.slice(1).map((b, i) => {
    const a = stops[i], k = old.find(o => same(o.a, a) && same(o.b, b));
    if (force?.leg === i) { if (force.mode === 'straight') return straight(a, b); need.push(i); return straight(a, b, 'Đang tìm đường…'); }
    if (k) return k.l;
    need.push(i); return straight(a, b, 'Đang tìm đường…');
  });
  await saveTrip({ ...t, stops, legs });
  await Promise.all(need.map(async i => {
    const a = stops[i], b = stops[i + 1];
    const leg = await provider.route([a.lng, a.lat], [b.lng, b.lat]).catch(e => straight(a, b, (e?.message?.startsWith('Ngoài') || e?.message?.startsWith('Không')) ? e.message + ', đang nối thẳng' : 'Chưa tìm được đường, đang nối thẳng'));
    const now = S.trips.find(x => x.id === id);
    if (!now) return;
    // điểm dừng có thể đã đổi trong lúc chờ mạng
    const j = now.stops.findIndex((s, n) => n < now.stops.length - 1 && same(s, a) && same(now.stops[n + 1], b));
    if (j >= 0) await saveTrip({ ...now, legs: now.legs.map((l, n) => n === j ? leg : l) });
  }));
}
export function addStop(p: { name?: string; lng: number; lat: number }) {
  const t = S.trips.find(x => x.id === S.editing);
  if (!t) return;
  return setStops(t.id, [...t.stops, { id: uid(), name: p.name || `Điểm ${t.stops.length + 1}`, lng: p.lng, lat: p.lat }]);
}

/* ---------- Cài đặt ---------- */
export async function setSettings(p: Partial<Settings>) {
  const settings = { ...S.settings, ...p };
  set({ settings }); guard.vehicle = settings.vehicle;
  await db.kvPut('settings', settings);
}

/* ---------- Radar ---------- */
const ANNOUNCE_INTERVAL_MS = 60000;
let told: Poi[] = [], lastAnnounced = -Infinity, radarSeq = 0;
export async function scan(at: LngLat) {
  const { radarKm, radarCats } = S.settings, seq = ++radarSeq;
  if (!radarCats.length) { set({ radar: [], radarAt: at, radarErr: '' }); return; }
  set({ radarBusy: true, radarAt: at, radarErr: '' });
  try {
    const list = dropDuplicates(await provider.pois(at, radarKm, radarCats));
    if (seq !== radarSeq) return;
    const mine: Poi[] = S.places.filter(p => radarCats.includes(p.cat) && dist(at, [p.lng, p.lat]) <= radarKm * 1000)
      .map(p => ({ id: 'me' + p.id, name: p.name, cat: p.cat, lat: p.lat, lng: p.lng, score: 20 + p.rating, detail: p.status === 'been' ? `Bạn đã ghé${p.rating ? `, chấm ${p.rating}/5` : ''}` : 'Bạn đã lưu để ghé' }));
    const rank = (p: Poi) => (p.score ?? 0) - dist(at, [p.lng, p.lat]) / (radarKm * 250);
    const radar = [...mine, ...list.filter(p => !mine.some(m => dist([m.lng, m.lat], [p.lng, p.lat]) < 40))].sort((a, b) => rank(b) - rank(a)).slice(0, 80);
    set({ radar, radarBusy: false });
  } catch { if (seq === radarSeq) set({ radarBusy: false, radarErr: 'Không tải được địa điểm quanh đây. Kiểm tra mạng rồi quét lại.' }); }
}

function announceNearby(fix: Fix) {
  if (fix.t - lastAnnounced < ANNOUNCE_INTERVAL_MS) return;
  const poi = pickAnnouncement(S.radar, fix, told);
  if (!poi) return;
  told.push(poi); lastAnnounced = fix.t;
  const title = `${poiLabel(poi)}: ${poi.name}`, distance = `Cách ${fmtKm(dist([fix.lng, fix.lat], [poi.lng, poi.lat]) / 1000)}`;
  notify({ kind: 'radar', title, body: [distance, poi.detail].filter(Boolean).join('. '), at: [poi.lng, poi.lat] }, 9000);
  alertUser(title, distance, S.settings.voice, 'normal');
}

/* ---------- Ghi hành trình ---------- */
const guard = new Guard();
let stopWatch: (() => void) | null = null, lastScan: { p: LngLat; t: number } | null = null, roadBusy = false, roadRetry = 0;

const saveDraft = () => db.kvPut('live', S.rec).catch(warnNotSaved);

async function onFix(f: Fix) {
  if (f.acc > 60) return;
  const r = S.rec;
  if (f.speed == null && S.fix && f.t > S.fix.t) f = { ...f, speed: Math.min(60, dist([S.fix.lng, S.fix.lat], [f.lng, f.lat]) / ((f.t - S.fix.t) / 1000)) };
  if (r.on && !r.paused) {
    const rec = appendFix(r, f);
    if (rec !== r) {
      set({ rec });
      if (!rec.sim && rec.pts.length % 10 === 0) saveDraft();
    }
  }
  set({ fix: f });
  const p: LngLat = [f.lng, f.lat];
  if (S.settings.zoneAlerts && !roadBusy && Date.now() > roadRetry) {
    roadBusy = true;
    provider.roads(p).then(idx => {
      const ev = guard.update(f, idx);
      set({ road: guard.state, roadErr: false });
      for (const e of ev) {
        const lim = `Tối đa ${e.state.limit} km/h${e.state.source === 'law' ? ' (theo luật)' : ''}`;
        const [title, body, kind]: [string, string, Notice['kind']] =
          e.type === 'over' ? ['Bạn đang chạy quá tốc độ', `${e.speed} km/h, tối đa ${e.state.limit}`, 'over']
          : e.type === 'limit' ? [`Tốc độ tối đa ${e.state.limit} km/h`, `Trước đó là ${e.from} km/h`, 'limit']
          : [e.type === 'enter' ? 'Vào khu dân cư' : 'Hết khu dân cư', lim, 'zone'];
        notify({ kind, title, body }); alertUser(title, body.replaceAll('km/h', 'ki lô mét giờ'), S.settings.voice, 'urgent');
      }
    }).catch(() => { /* mất sóng thì nghỉ 30 giây, không gọi dồn máy chủ */ roadRetry = Date.now() + 30000; set({ roadErr: true }); }).finally(() => { roadBusy = false; });
  }
  if (S.settings.radarOn) {
    if (!lastScan || (dist(lastScan.p, p) > S.settings.radarKm * 250 && f.t - lastScan.t > 60000)) { lastScan = { p, t: f.t }; scan(p); }
    announceNearby(f);
  }
}
function reset() { stopWatch?.(); stopWatch = null; guard.state = null; guard.vehicle = S.settings.vehicle; lastScan = null; lastAnnounced = -Infinity; roadRetry = 0; }

const bad = (m: string) => {
  if (provider.name === 'pack') { // bản dùng thử chạy trong khung không có quyền vị trí
    if (!S.rec.pts.length) set({ rec: { ...S.rec, on: false }, follow: false });
    stopWatch?.(); stopWatch = null;
    notify({ kind: 'info', title: 'Bản dùng thử không đọc được GPS', body: 'Mở Chuyến đi, chọn một chuyến rồi bấm Chạy thử để xem lúc đang chạy.' }, 12000); return;
  }
  notify({ kind: 'bad', title: 'Chưa định vị được', body: m }, 9000); };
/** Bật định vị mà không ghi: chỉ dẫn đường, radar và cảnh báo. */
export async function locate() {
  if (!stopWatch) { reset(); stopWatch = await watchGps(onFix, bad); }
  set({ follow: true });
  if (S.fix) camera.fly([S.fix.lng, S.fix.lat], 14);
}
export async function startRec() {
  reset(); told = [];
  set({ rec: { on: true, paused: false, sim: false, start: Date.now(), pts: [], km: 0 }, follow: true, tab: 'map', sel: null });
  stopWatch = await watchGps(onFix, bad);
}
export function startSim(coords: LngLat[]) {
  reset(); told = [];
  set({ rec: { on: true, paused: false, sim: true, start: Date.now(), pts: [], km: 0 }, follow: true, tab: 'map', sel: null, editing: null, picking: false, focusTrack: null });
  camera.fly(coords[0], 14);
  stopWatch = simulate(coords, onFix, () => { stopWatch = null; notify({ kind: 'info', title: 'Đã tới nơi', body: 'Bấm Kết thúc để lưu lại hành trình.' }); }, () => S.rec.paused);
}
export async function pauseRec() {
  const paused = !S.rec.paused;
  set({ rec: { ...S.rec, paused, resumed: !paused } });
  if (!paused && !stopWatch && !S.rec.sim) stopWatch = await watchGps(onFix, bad);
}
let ending = false;
export async function endRec(save: boolean) {
  if (ending) return;
  ending = true;
  try { await finishRecording(save); } finally { ending = false; }
}
async function finishRecording(save: boolean) {
  const r = S.rec, track = save && r.pts.length > 1 ? toTrack(r) : null;
  reset();
  if (track) {
    // bản nháp chỉ được xoá sau khi hành trình đã nằm an toàn trên máy
    try { await db.put('tracks', track); }
    catch { set({ rec: { ...r, paused: true } }); warnNotSaved(); return; }
  }
  await db.kvDel('live').catch(() => {});
  set({ rec: { ...r, on: false, pts: [], breaks: undefined, km: 0 }, road: null, follow: false, fix: r.sim ? null : S.fix, radar: [], radarAt: null });
  if (track) set({ tracks: [...S.tracks.filter(t => t.id !== track.id), track], tab: 'recap', focusTrack: track.id });
  else if (save) notify({ kind: 'info', title: 'Chưa có đường để lưu', body: 'Hành trình cần ít nhất vài chục mét di chuyển.' });
}
export async function saveTrack(t: Track) { set({ tracks: S.tracks.some(x => x.id === t.id) ? S.tracks.map(x => x.id === t.id ? t : x) : [...S.tracks, t] }); await persist('tracks', t); }
export async function removeTrack(id: string) { set({ tracks: S.tracks.filter(t => t.id !== id), focusTrack: null }); await db.del('tracks', id); }

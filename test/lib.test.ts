import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { decodePolyline, dist, parseCoord, segDist } from '../src/lib/geo';
import { Guard, RoadIndex, legalLimit } from '../src/lib/roads';
import { gmapsRoute, gmapsSearchArea, toKml } from '../src/lib/share';
import { packProvider } from '../src/lib/pack';
import { parsePois, parseRoads } from '../src/lib/live';
import type { Fix, LngLat, Road } from '../src/lib/types';

const fix = (lng: number, i: number, kmh = 40, lat = 21): Fix => ({ lng, lat, t: i * 1000, acc: 5, ele: null, speed: kmh / 3.6, heading: 90 });
// đường chạy thẳng về hướng đông, khu dân cư từ 105.010 tới 105.020
const road = (p: Partial<Road> = {}): Road => ({ coords: [[105, 21], [105.03, 21]], cls: 'primary', dual: false, ...p });
const zone: LngLat[] = [[105.01, 20.999], [105.02, 20.999], [105.02, 21.001], [105.01, 21.001], [105.01, 20.999]];
const ride = (g: Guard, idx: RoadIndex, kmh = 40) => { const ev = []; for (let i = 0; i < 280; i++) ev.push(...g.update(fix(105 + i * 0.0001, i, kmh), idx)); return ev; };

describe('cảnh báo', () => {
  it('báo vào rồi ra khu dân cư, mỗi thứ đúng một lần', () => {
    const ev = ride(new Guard(), new RoadIndex([road()], [zone]));
    expect(ev.map(e => [e.type, e.state.limit])).toEqual([['enter', 50], ['leave', 60]]);
  });
  it('mức biển báo thắng mức luật, và báo khi đổi mức', () => {
    const ev = ride(new Guard(), new RoadIndex([road({ coords: [[105, 21], [105.012, 21]], speed: 60 }), road({ coords: [[105.012, 21], [105.03, 21]], speed: 40 })], []));
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ type: 'limit', from: 60, state: { limit: 40, source: 'sign' } });
  });
  it('GPS nhảy một nhịp không gây báo nhầm', () => {
    const g = new Guard(), idx = new RoadIndex([road()], [zone]);
    const xs = [105.001, 105.002, 105.015, 105.003, 105.004, 105.005];
    expect(xs.flatMap((x, i) => g.update(fix(x, i), idx))).toEqual([]);
  });
  it('quá tốc độ chỉ nhắc lại sau 30 giây', () => {
    const over = ride(new Guard(), new RoadIndex([road()], []), 80).filter(e => e.type === 'over');
    expect(over.length).toBeGreaterThanOrEqual(8); expect(over.length).toBeLessThanOrEqual(10);
  });
  it('maxspeed 80 cho ô tô không áp cho xe máy; mức luật đúng Thông tư 38', () => {
    expect(new Guard().read(fix(105.001, 0), new RoadIndex([road({ speed: 80 })], []))).toMatchObject({ limit: 60, source: 'law' });
    expect([legalLimit(true, true, 'moto'), legalLimit(true, false, 'moto'), legalLimit(false, true, 'moto'), legalLimit(false, false, 'moto'), legalLimit(false, true, 'moped')]).toEqual([60, 50, 70, 60, 40]);
  });
});

describe('chia sẻ', () => {
  it('tìm quán trên Google Maps quanh vùng đang xem', () => {
    expect(gmapsSearchArea('quán ăn ngon', [105.3612345678, 23.25], 13.456)).toBe('https://www.google.com/maps/search/qu%C3%A1n%20%C4%83n%20ngon/@23.25,105.361235,14.46z');
    expect(gmapsSearchArea('cafe', [105, 23], 9)).toMatch(/,10z$/);
    expect(gmapsSearchArea('cafe', [105, 23], 0)).toMatch(/,3z$/);
    expect(gmapsSearchArea('cafe', [105, 23], 22)).toMatch(/,21z$/);
  });
  const stops = Array.from({ length: 14 }, (_, i) => ({ lat: 21 + i / 10, lng: 105 }));
  it('chia link theo giới hạn của Google và nối liền nhau', () => {
    for (const mid of [9, 3]) {
      const u = gmapsRoute(stops, mid).map(x => new URL(x).searchParams);
      u.forEach(p => expect((p.get('waypoints')?.split('|') ?? []).length).toBeLessThanOrEqual(mid));
      for (let i = 1; i < u.length; i++) expect(u[i].get('origin')).toBe(u[i - 1].get('destination'));
      expect(u[0].get('origin')).toBe('21,105'); expect(u[u.length - 1].get('destination')).toBe('22.3,105');
    }
    expect(gmapsRoute(stops.slice(0, 11))).toHaveLength(1);
    expect(gmapsRoute(stops.slice(0, 2))[0]).not.toContain('waypoints');
  });
  it('KML thoát ký tự đặc biệt', () => {
    const k = toKml('A & B', { places: [{ id: '1', name: '<Quán>', cat: 'food', lat: 21, lng: 105, status: 'been', rating: 0, note: '', photos: [], createdAt: 0 }] });
    expect(k).toContain('A &amp; B'); expect(k).toContain('&lt;Quán&gt;'); expect(k).toContain('105.000000,21.000000');
  });
});

describe('dữ liệu', () => {
  it('toạ độ và polyline', () => {
    expect(parseCoord('22.82, 104.98')).toEqual([104.98, 22.82]); expect(parseCoord('Hà Giang')).toBeNull(); expect(parseCoord('quán 22')).toBeNull();
    expect(decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@', 5)).toEqual([[-120.2, 38.5], [-120.95, 40.7], [-126.453, 43.252]]);
  });
  it('đọc Overpass', () => {
    const r = parseRoads([{ type: 'way', tags: { highway: 'trunk', maxspeed: '60', oneway: 'yes', lanes: '2', 'zone:traffic': 'VN:urban' }, geometry: [{ lat: 21, lon: 105 }, { lat: 21.1, lon: 105 }] }, { type: 'way', tags: { landuse: 'residential' }, geometry: [[0, 0], [1, 0], [1, 1], [0, 0]].map(([lon, lat]) => ({ lon, lat })) }]);
    expect(r.roads[0]).toMatchObject({ speed: 60, dual: true, urban: true }); expect(r.zones).toHaveLength(1);
    expect(parsePois([{ type: 'node', id: 1, lat: 1, lon: 2, tags: { amenity: 'cafe', name: 'Võng' } }, { type: 'node', id: 2, lat: 1, lon: 2, tags: { amenity: 'restaurant' } }, { type: 'way', id: 3, center: { lat: 1, lon: 2 }, tags: { amenity: 'fuel' } }]).map(p => p.cat)).toEqual(['cafe', 'fuel']);
  });
  const P = packProvider(JSON.parse(readFileSync('demo-data/pack.json', 'utf8')));
  it('tìm đường Hà Giang – Đồng Văn theo QL4C', async () => {
    const a: LngLat = [104.98361, 22.82639], b: LngLat = [105.3627, 23.2783], l = await P.route(a, b);
    expect(l.km).toBeGreaterThan(115); expect(l.km).toBeLessThan(165);
    expect(dist(l.coords[0], a)).toBeLessThan(400); expect(dist(l.coords[l.coords.length - 1], b)).toBeLessThan(400);
    for (let i = 1; i < l.coords.length; i++) expect(dist(l.coords[i - 1], l.coords[i])).toBeLessThan(1500);
    const back = await P.route(b, a); expect(Math.abs(back.km - l.km)).toBeLessThan(10);
  });
  it('tìm không dấu', async () => { expect((await P.search('dong van', [105.3, 23.2]))[0].name).toMatch(/Đồng Văn/); });
  it('segDist', () => expect(segDist([105, 21.001], [104.99, 21], [105.01, 21])).toBeCloseTo(110.6, 0));
});

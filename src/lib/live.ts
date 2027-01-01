import type { Cat, Leg, LngLat, Poi, Provider, Road } from './types';
import { rankResults, type Settlement } from './search';
import { decodePolyline, dist } from './geo';
import { cached, json } from './net';
import { RoadIndex } from './roads';

const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
async function overpass(q: string) {
  let err: unknown;
  for (const u of OVERPASS) try { return await json(u, 'data=' + encodeURIComponent(q)); } catch (e) { err = e; }
  throw err;
}

const FILTERS: Record<Cat, string[]> = {
  view: ['["tourism"~"^(viewpoint|attraction)$"]', '["waterway"="waterfall"]', '["natural"~"^(cave_entrance|beach)$"]["name"]'],
  photo: ['["tourism"~"^(artwork|viewpoint)$"]["name"]', '["historic"]["name"]'],
  food: ['["amenity"~"^(restaurant|fast_food|food_court)$"]'],
  cafe: ['["amenity"="cafe"]'],
  hotel: ['["tourism"~"^(hotel|guest_house|hostel|motel)$"]'],
  fuel: ['["amenity"="fuel"]'],
  repair: ['["shop"~"^(motorcycle_repair|motorcycle|car_repair|tyres)$"]', '["service:vehicle:motorcycle_repair"="yes"]'],
};
export function catOf(t: Record<string, string>): Cat | undefined {
  if (/^(restaurant|fast_food|food_court)$/.test(t.amenity)) return 'food';
  if (t.amenity === 'cafe') return 'cafe';
  if (t.amenity === 'fuel') return 'fuel';
  if (/^(hotel|guest_house|hostel|motel)$/.test(t.tourism)) return 'hotel';
  if (/^(motorcycle_repair|motorcycle|car_repair|tyres)$/.test(t.shop) || t['service:vehicle:motorcycle_repair']) return 'repair';
  if (/^(viewpoint|attraction)$/.test(t.tourism) || t.waterway === 'waterfall' || /^(cave_entrance|beach|peak)$/.test(t.natural)) return 'view';
  if (t.historic || t.tourism === 'artwork') return 'photo';
}
/** OSM không có điểm đánh giá; xếp theo mức đầy đủ thông tin, là dấu hiệu gián tiếp nơi có người quan tâm. */
export const osmScore = (t: Record<string, string>) =>
  ['wikidata', 'wikipedia', 'website', 'opening_hours', 'phone', 'cuisine', 'image', 'description'].reduce((s, k) => s + (t[k] ? 1 : 0), 0) + (t.name ? 1 : 0);

export function parsePois(els: any[]): Poi[] {
  const out: Poi[] = [];
  for (const e of els) {
    const t = e.tags ?? {}, cat = catOf(t), lat = e.lat ?? e.center?.lat, lng = e.lon ?? e.center?.lon;
    if (!cat || lat == null) continue;
    const name = t.name ?? (cat === 'fuel' ? t.brand ?? 'Cây xăng' : cat === 'view' && t.tourism === 'viewpoint' ? 'Điểm ngắm cảnh' : '');
    if (!name) continue;
    out.push({ id: e.type + e.id, name, cat, lat, lng, score: osmScore(t), detail: [t.cuisine?.replace(/[_;]/g, ' '), t['addr:street'], t.opening_hours].filter(Boolean).join(' · ') || undefined });
  }
  return out;
}

export function parseRoads(els: any[]): { roads: Road[]; zones: LngLat[][] } {
  const roads: Road[] = [], zones: LngLat[][] = [];
  const line = (g: any[]) => g.map(p => [p.lon, p.lat] as LngLat);
  for (const e of els) {
    const t = e.tags ?? {};
    if (t.landuse) {
      const rings = e.type === 'way' ? [e.geometry] : (e.members ?? []).filter((m: any) => m.role === 'outer').map((m: any) => m.geometry);
      for (const g of rings) if (g?.length > 3) { const l = line(g), a = l[0], b = l[l.length - 1]; if (a[0] === b[0] && a[1] === b[1]) zones.push(l); }
      continue;
    }
    if (!t.highway || !e.geometry) continue;
    const zone = t['zone:traffic'] ?? t['maxspeed:type'] ?? t['source:maxspeed'] ?? '';
    const sp = parseInt(t['maxspeed:motorcycle'] ?? t.maxspeed, 10);
    roads.push({
      coords: line(e.geometry), cls: t.highway, name: t.ref ?? t.name,
      speed: sp > 0 ? sp : undefined,
      dual: t.dual_carriageway === 'yes' || (t.oneway === 'yes' && parseInt(t.lanes, 10) >= 2),
      urban: /urban/i.test(zone) ? true : /rural/i.test(zone) ? false : undefined,
    });
  }
  return { roads, zones };
}

const CELL = 0.05;
const indexes = new Map<string, RoadIndex>();
async function roadCell(x: number, y: number) {
  const k = `r/${x}/${y}`;
  let idx = indexes.get(k);
  if (idx) return idx;
  const b = [y * CELL - 0.002, x * CELL - 0.002, (y + 1) * CELL + 0.002, (x + 1) * CELL + 0.002].map(n => n.toFixed(4)).join(',');
  const d = await cached(k, 30, async () => parseRoads((await overpass(
    `[out:json][timeout:25];(way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified)(_link)?$"](${b});wr["landuse"~"^(residential|commercial|retail)$"](${b}););out tags geom;`)).elements));
  if (indexes.size > 12) indexes.delete(indexes.keys().next().value!);
  indexes.set(k, idx = new RoadIndex(d.roads, d.zones));
  return idx;
}

/** Tải sẵn dữ liệu đường dọc lộ trình để vẫn báo khu dân cư khi mất sóng. */
export async function prefetch(coords: LngLat[], tick: (done: number, total: number) => void) {
  const cells = new Set<string>();
  for (const [x, y] of coords) cells.add(Math.floor(x / CELL) + '/' + Math.floor(y / CELL));
  let i = 0, fail = 0;
  for (const c of cells) {
    const [x, y] = c.split('/').map(Number);
    try { await roadCell(x, y); fail = 0; } catch (e) { if (++fail >= 3) throw e; }
    tick(++i, cells.size);
    await new Promise(r => setTimeout(r, 1100)); // máy chủ công cộng, gọi từ tốn
  }
}

const SETTLEMENT_LAYERS = ['state', 'county', 'city', 'district', 'locality'].map(layer => '&layer=' + layer).join('');
async function photon(q: string, filter: string): Promise<Settlement[]> {
  const j = await json(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=10&bbox=102,7,118,23.6${filter}`, undefined, 12000);
  return j.features.map((f: any) => {
    const p = f.properties;
    return {
      id: `${p.osm_type}${p.osm_id}`, name: p.name || [p.housenumber, p.street].filter(Boolean).join(' ') || q,
      lng: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], cat: catOf({ [p.osm_key]: p.osm_value }), placeType: p.osm_value,
      detail: [p.street, p.district, p.city, p.county, p.state].filter((x, i, a) => x && a.indexOf(x) === i && x !== p.name).slice(0, 3).join(', '),
    };
  });
}

export const live: Provider = {
  name: 'live',
  async search(q, near) {
    const bias = near ? `&lat=${near[1].toFixed(3)}&lon=${near[0].toFixed(3)}` : '';
    const [settlements, others] = await Promise.all([
      photon(q, '&countrycode=VN&osm_tag=place' + SETTLEMENT_LAYERS).catch(() => []),
      photon(q, bias),
    ]);
    return rankResults(q, settlements, others).map(({ placeType, ...poi }: Poi & { placeType?: string }) => poi);
  },
  async pois(at, km, cats) {
    // làm tròn tâm về lưới ~1 km và lọc lại bên dưới, để không gọi lại máy chủ sau mỗi vài mét
    const c: LngLat = [Math.round(at[0] * 100) / 100, Math.round(at[1] * 100) / 100];
    const q = cats.flatMap(k => FILTERS[k]).map(f => `nwr${f}(around:${Math.round((km + 0.8) * 1000)},${c[1]},${c[0]});`).join('');
    const list = await cached(`p/${c}/${km}/${[...cats].sort()}`, 7, async () => parsePois((await overpass(`[out:json][timeout:25];(${q});out tags center 400;`)).elements));
    return list.filter(p => cats.includes(p.cat!) && dist(at, [p.lng, p.lat]) <= km * 1000);
  },
  roads: at => roadCell(Math.floor(at[0] / CELL), Math.floor(at[1] / CELL)),
  route: (a, b) => cached(`l/${a}/${b}`, 90, async (): Promise<Leg> => {
    try {
      const q = { locations: [a, b].map(p => ({ lon: p[0], lat: p[1] })), costing: 'motorcycle', costing_options: { motorcycle: { use_highways: 0.1 } }, directions_type: 'none', units: 'kilometers' };
      const { trip } = await json('https://valhalla1.openstreetmap.de/route?json=' + encodeURIComponent(JSON.stringify(q)));
      return { mode: 'road', coords: decodePolyline(trip.legs[0].shape), km: trip.summary.length, min: trip.summary.time / 60 };
    } catch {
      const j = await json(`https://router.project-osrm.org/route/v1/driving/${a};${b}?overview=full&geometries=geojson`);
      const r = j.routes[0];
      return { mode: 'road', coords: r.geometry.coordinates, km: r.distance / 1000, min: r.duration / 60, warn: 'Đường tính cho ô tô, có thể qua cao tốc' };
    }
  }),
};

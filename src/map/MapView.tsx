import { useEffect, useRef } from 'react';
import * as ml from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { Pack } from '../lib/pack';
import type { LngLat, Poi } from '../lib/types';
import { bbox, circle } from '../lib/geo';
import { isRealRide, segments } from '../lib/recording';
import { addStop, camera, get, notify, set, subscribe, type State } from '../lib/store';
import { buildStyle, fallbackStyle, fc } from './style';
import { provideImages } from './images';

const pt = (c: LngLat, properties: any) => ({ type: 'Feature', properties, geometry: { type: 'Point', coordinates: c } });
const ln = (c: any[], properties: any = {}) => ({ type: 'Feature', properties, geometry: { type: 'LineString', coordinates: c.map(p => [p[0], p[1]]) } });

/** Từ trạng thái app ra dữ liệu từng lớp. Mỗi lớp khai báo phần trạng thái nó phụ thuộc để không vẽ lại thừa. */
const LAYERS: Record<string, { deps: (s: State) => any[]; data: (s: State) => any[] }> = {
  'x-trips': {
    deps: s => [s.trips, s.editing, s.tab],
    data: s => shownTrips(s).flatMap(t => t.legs.map(l => ln(l.coords, { c: t.color, s: l.mode === 'straight' }))),
  },
  'x-stops': {
    deps: s => [s.trips, s.editing, s.tab],
    data: s => shownTrips(s).flatMap(t => t.stops.map((p, i) => pt([p.lng, p.lat], { i: String(i + 1), n: s.editing ? p.name : '', c: t.color }))),
  },
  'x-tracks': {
    deps: s => [s.tracks, s.focusTrack, s.tab],
    data: s => s.tab === 'recap' ? s.tracks.filter(t => s.focusTrack ? t.id === s.focusTrack : isRealRide(t)).flatMap(t => segments(t).map(segment => ln(segment, { c: '#d7263d' }))) : [],
  },
  'x-places': {
    deps: s => [s.places],
    data: s => s.places.map(p => pt([p.lng, p.lat], { id: p.id, n: p.name, i: `${p.status === 'been' ? 'cat' : 'want'}-${p.cat}` })),
  },
  'x-pois': {
    deps: s => [s.radar],
    data: s => s.radar.filter(p => !p.id.startsWith('me')).map((p, o) => pt([p.lng, p.lat], { id: p.id, n: p.name, i: 'want-' + p.cat, o })),
  },
  'x-radar': {
    deps: s => [s.radarAt, s.settings.radarKm],
    data: s => s.radarAt ? [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [circle(s.radarAt, s.settings.radarKm)] } }] : [],
  },
  'x-rec': { deps: s => [s.rec.pts], data: s => segments(s.rec).map(segment => ln(segment)) },
  'x-sel': { deps: s => [s.sel], data: s => s.sel ? [pt([s.sel.lng, s.sel.lat], {})] : [] },
  'x-me': { deps: s => [s.fix], data: s => s.fix ? [pt([s.fix.lng, s.fix.lat], { h: s.fix.heading ?? 0 })] : [] },
};
const shownTrips = (s: State) => s.editing ? s.trips.filter(t => t.id === s.editing) : s.tab === 'trips' ? s.trips : [];

export default function MapView({ pack }: { pack: Pack | null }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const map = new ml.Map({
      container: box.current!, style: fallbackStyle(), attributionControl: false, maxPitch: 75,
      ...(pack ? { center: [105.2, 23.03], zoom: 9.2, minZoom: 8, maxBounds: [[104.8, 22.65], [105.65, 23.45]] } : { center: [106.3, 16.4], zoom: 4.8 }),
    } as ml.MapOptions);
    (window as any).__map = map;
    map.addControl(new ml.AttributionControl({ compact: true }), 'bottom-left');
    map.addControl(new ml.ScaleControl({ maxWidth: 90 }), 'bottom-left');
    provideImages(map);

    const pad = () => {
      const wide = innerWidth >= 900, sheet = document.querySelector('.panel')?.getBoundingClientRect();
      return wide ? { top: 60, bottom: 60, left: 60, right: 80 } : { top: 80, right: 60, left: 40, bottom: sheet ? Math.max(40, box.current!.getBoundingClientRect().bottom - sheet.top + 24) : 60 };
    };
    // chờ bảng thông tin hiện ra rồi mới đo phần bản đồ còn trống
    camera.fly = (p, z) => { setTimeout(() => map.easeTo({ center: p, zoom: Math.min(z ?? 13, pack && get().base === 'sat' ? 13 : 22), padding: pad(), duration: 800 }), 40); };
    camera.fit = c => { if (c.length) { const b = bbox(c); setTimeout(() => map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: pad(), duration: 900, maxZoom: 15 }), 40); } };
    camera.zoom = () => map.getZoom();
    camera.center = () => map.getCenter().toArray() as LngLat;

    let last: Record<string, any[]> = {}, base = '', three = false, seq = 0, prev = get();
    const paint = () => {
      const s = get();
      for (const [id, l] of Object.entries(LAYERS)) {
        const d = l.deps(s), o = last[id];
        if (o && d.every((x, i) => x === o[i])) continue;
        const src = map.getSource(id) as ml.GeoJSONSource | undefined;
        if (!src) continue;
        src.setData(fc(l.data(s))); last[id] = d;
      }
    };
    const terrain = () => { map.setTerrain(three && map.getSource('dem') ? { source: 'dem', exaggeration: 1.4 } : null); };
    const restyle = async (b: State['base']) => {
      const n = ++seq;
      try {
        const st = await buildStyle(b, pack);
        if (n !== seq) return;
        map.setTerrain(null); map.setStyle(st, { diff: false });
        map.once('style.load', () => { last = {}; paint(); terrain(); });
      } catch { notify({ kind: 'bad', title: 'Chưa tải được bản đồ nền', body: 'Dữ liệu đã lưu vẫn dùng được. Chọn lại kiểu bản đồ khi có mạng.' }, 9000); }
    };
    const sync = () => {
      const s = get();
      if (s.base + s.baseTry !== base) { base = s.base + s.baseTry; restyle(s.base); }
      if (s.three !== three) { three = s.three; terrain(); map.easeTo({ pitch: three ? 60 : 0, ...(three ? { zoom: Math.min(map.getZoom(), 12.3) } : {}), bearing: three ? map.getBearing() : 0, duration: 900 }); }
      if (s.follow && s.fix && s.fix !== prev.fix) map.easeTo({ center: [s.fix.lng, s.fix.lat], zoom: Math.max(map.getZoom(), 13.5), padding: pad(), duration: 400, ...(three && s.fix.heading != null ? { bearing: s.fix.heading } : {}) });
      prev = s; paint();
    };
    const un = subscribe(sync);
    const online = () => { if (!map.getSource('dem')) set({ baseTry: get().baseTry + 1 }); };
    addEventListener('online', online);
    map.once('style.load', sync);
    map.on('dragstart', () => { if (get().follow) set({ follow: false }); });

    map.on('click', e => {
      const s = get(), r = 9;
      const hit = map.queryRenderedFeatures([[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]], { layers: ['x-places', 'x-pois'].filter(l => map.getLayer(l)) })[0];
      const id = hit?.properties.id, place = s.places.find(p => p.id === id);
      const p: Poi = place ?? s.radar.find(q => q.id === id) ?? { id: 'tap', name: '', lng: +e.lngLat.lng.toFixed(6), lat: +e.lngLat.lat.toFixed(6) };
      if (s.picking && s.editing) { addStop(p); return; }
      set({ sel: p });
    });
    map.on('mousemove', e => { map.getCanvas().style.cursor = get().picking ? 'crosshair' : map.getLayer('x-places') && map.queryRenderedFeatures(e.point, { layers: ['x-places', 'x-pois'] }).length ? 'pointer' : ''; });
    return () => { un(); removeEventListener('online', online); map.remove(); };
  }, []);
  return <div ref={box} className="map" role="application" aria-label="Bản đồ" />;
}

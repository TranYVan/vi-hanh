import type { LngLat, Place, Track, Trip } from './types';
import { CATS } from './types';
import { bbox, dist, measure, type Pt } from './geo';
import { segments } from './recording';

const ll = (p: { lat: number; lng: number }) => `${+p.lat.toFixed(6)},${+p.lng.toFixed(6)}`;

/** Link Maps URLs chính thức: máy có app Google Maps sẽ tự mở app. */
export const gmapsPlace = (p: { lat: number; lng: number }) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ll(p))}`;
/** Tìm theo tên quanh toạ độ, để xem ảnh và đánh giá trên Google Maps. */
export const gmapsLookup = (p: { name: string; lat: number; lng: number }) => `https://www.google.com/maps/search/${encodeURIComponent(p.name)}/@${ll(p)},17z`;
/** Tìm quanh vùng đang xem. MapLibre tính mức phóng theo ô 512 px, Google theo ô 256 px nên lệch nhau 1 mức. */
export function gmapsSearchArea(query: string, center: LngLat, mapZoom: number): string {
  const googleZoom = Math.min(21, Math.max(3, +(mapZoom + 1).toFixed(2)));
  return `https://www.google.com/maps/search/${encodeURIComponent(query)}/@${ll({ lng: center[0], lat: center[1] })},${googleZoom}z`;
}
export const gmapsNavigate = (p: { lat: number; lng: number }) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(ll(p))}&travelmode=two-wheeler&dir_action=navigate`;

/**
 * Google Maps nhận tối đa 9 điểm giữa mỗi link (3 nếu mở bằng trình duyệt điện thoại).
 * Chuyến dài hơn được cắt thành nhiều link, link sau bắt đầu ở nơi link trước kết thúc.
 */
export function gmapsRoute(stops: { lat: number; lng: number }[], maxMid = 9): string[] {
  const out: string[] = [];
  for (let i = 0; i < stops.length - 1; i += maxMid + 1) {
    const s = stops.slice(i, i + maxMid + 2), mid = s.slice(1, -1);
    out.push(`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(ll(s[0]))}&destination=${encodeURIComponent(ll(s[s.length - 1]))}`
      + (mid.length ? `&waypoints=${encodeURIComponent(mid.map(ll).join('|'))}` : '') + '&travelmode=two-wheeler');
  }
  return out;
}
/** Google Earth không nhận lộ trình qua link, chỉ nhận vị trí camera; lộ trình đi theo file KML. */
export const earthPlace = (p: { lat: number; lng: number }) => `https://earth.google.com/web/search/${ll(p)}/@${ll(p)},0a,1500d,35y,0h,60t,0r`;
export function earthView(coords: Pt[]): string {
  const b = bbox(coords), d = Math.max(1500, dist([b[0], b[1]], [b[2], b[3]]) * 1.6);
  return `https://earth.google.com/web/@${ll({ lng: (b[0] + b[2]) / 2, lat: (b[1] + b[3]) / 2 })},0a,${Math.round(d)}d,35y,0h,45t,0r`;
}
/** Rút một bản ghi GPS thành vài điểm dừng để Google Maps chỉ đúng con đường đã đi. */
export function trackStops(t: Track, n = 11): { lng: number; lat: number }[] {
  const k = Math.min(n, t.pts.length);
  return Array.from({ length: k }, (_, i) => { const p = t.pts[Math.round((i / (k - 1 || 1)) * (t.pts.length - 1))]; return { lng: p[0], lat: p[1] }; });
}

export const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]!));
const kmlColor = (hex: string) => 'ff' + hex.slice(5, 7) + hex.slice(3, 5) + hex.slice(1, 3);
const line = (c: Pt[]) => c.map(p => `${p[0].toFixed(6)},${p[1].toFixed(6)}`).join(' ');
const mark = (name: string, p: { lat: number; lng: number }, note = '', color = '#d7263d') =>
  `<Placemark><name>${esc(name)}</name>${note ? `<description>${esc(note)}</description>` : ''}<Style><IconStyle><color>${kmlColor(color)}</color></IconStyle></Style><Point><coordinates>${p.lng.toFixed(6)},${p.lat.toFixed(6)}</coordinates></Point></Placemark>`;
const path = (name: string, c: Pt[], color: string) =>
  `<Placemark><name>${esc(name)}</name><Style><LineStyle><color>${kmlColor(color)}</color><width>5</width></LineStyle></Style><LineString><tessellate>1</tessellate><coordinates>${line(c)}</coordinates></LineString></Placemark>`;

export function toKml(title: string, x: { trips?: Trip[]; tracks?: Track[]; places?: Place[] }): string {
  const body = [
    ...(x.trips ?? []).map(t => `<Folder><name>${esc(t.name)}</name>`
      + t.legs.map((l, i) => l.coords.length > 1 ? path(`${t.stops[i].name} → ${t.stops[i + 1].name}`, l.coords, t.color) : '').join('')
      + t.stops.map((s, i) => mark(`${i + 1}. ${s.name}`, s, s.note, t.color)).join('') + '</Folder>'),
    ...(x.tracks ?? []).flatMap(t => segments(t).map(segment => path(t.name, segment, '#d7263d'))),
    ...(x.places ?? []).map(p => mark(p.name, p, [CATS[p.cat].label, p.status === 'been' ? 'Đã trải nghiệm' : 'Dự định', p.note].filter(Boolean).join('. '), CATS[p.cat].color)),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${esc(title)}</name>${body.join('')}</Document></kml>`;
}
export function toGpx(t: Track): string {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Vi Hanh" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>${esc(t.name)}</name>`
    + segments(t).map(segment => '<trkseg>' + segment.map(p => `<trkpt lat="${p[1].toFixed(6)}" lon="${p[0].toFixed(6)}">${p[3] != null ? `<ele>${p[3].toFixed(1)}</ele>` : ''}<time>${new Date(p[2]).toISOString()}</time></trkpt>`).join('') + '</trkseg>').join('') + '</trk></gpx>';
}
/** Đọc GPX từ Strava, Garmin, Google Takeout… để đưa chuyến cũ vào recap. */
export function fromGpx(xml: string, fallback: string): Omit<Track, 'id'> {
  const d = new DOMParser().parseFromString(xml, 'application/xml');
  if (d.querySelector('parsererror')) throw new Error('File GPX không đọc được');
  const pts: Track['pts'] = [], breaks: number[] = [];
  for (const segment of d.querySelectorAll('trkseg')) {
    const segmentPts = [...segment.querySelectorAll('trkpt')].map(e => {
      const t = Date.parse(e.querySelector('time')?.textContent ?? ''), h = parseFloat(e.querySelector('ele')?.textContent ?? '');
      return [parseFloat(e.getAttribute('lon')!), parseFloat(e.getAttribute('lat')!), t, isNaN(h) ? null : h, null] as Track['pts'][number];
    }).filter(p => isFinite(p[0]) && isFinite(p[1]));
    if (pts.length && segmentPts.length) breaks.push(pts.length);
    pts.push(...segmentPts);
  }
  if (pts.length < 2) throw new Error('File GPX không có đường đi nào');
  if (pts.some(p => isNaN(p[2]))) throw new Error('File GPX thiếu thời gian nên không biết chuyến đi ngày nào');
  const m = measure(pts, breaks);
  return { name: d.querySelector('trk > name, metadata > name')?.textContent?.trim() || fallback, start: pts[0][2], end: pts[pts.length - 1][2], pts, breaks, km: m[m.length - 1] / 1000, source: 'gpx' };
}
export const tripCoords = (t: Trip): LngLat[] => t.legs.length ? t.legs.flatMap(l => l.coords) : t.stops.map(s => [s.lng, s.lat]);

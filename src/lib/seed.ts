import type { Place, Provider, Stop, Track, TrackPt, Trip } from './types';
import { along, measure } from './geo';
import { uid } from './store';

/** Dữ liệu mẫu cho bản dùng thử: một vòng Hà Giang 3 ngày. Ghi chú và điểm chấm là ví dụ. */
const P: Record<string, [string, number, number]> = {
  hg: ['TP Hà Giang', 104.98361, 22.82639], qb: ['Quản Bạ', 104.9945, 23.0665], ym: ['Yên Minh', 105.1445, 23.1175], dv: ['Đồng Văn', 105.3627, 23.2783],
  lc: ['Cột cờ Lũng Cú', 105.31633, 23.36345], mp: ['Đèo Mã Pì Lèng', 105.41194, 23.24071], mv: ['Mèo Vạc', 105.4117, 23.1622], dg: ['Du Già', 105.2106, 22.9156],
};
const DAYS: [string, string[], number][] = [['Hà Giang – Đồng Văn', ['hg', 'qb', 'ym', 'dv'], 8], ['Lũng Cú – Mã Pì Lèng – Mèo Vạc', ['dv', 'lc', 'dv', 'mp', 'mv'], 7.5], ['Mèo Vạc – Du Già – Hà Giang', ['mv', 'dg', 'hg'], 8]];

export async function seed(pr: Provider): Promise<{ places: Place[]; trips: Trip[]; tracks: Track[] }> {
  const legs = new Map<string, Awaited<ReturnType<Provider['route']>>>();
  const leg = async (a: string, b: string) => { const k = a + b; if (!legs.has(k)) legs.set(k, await pr.route([P[a][1], P[a][2]], [P[b][1], P[b][2]])); return legs.get(k)!; };
  const d0 = new Date(); d0.setDate(d0.getDate() - 12); d0.setHours(0, 0, 0, 0);
  const tracks: Track[] = [];
  for (const [i, [name, ks, h]] of DAYS.entries()) {
    const coords = [];
    for (let j = 1; j < ks.length; j++) coords.push(...(await leg(ks[j - 1], ks[j])).coords);
    const m = measure(coords), total = m[m.length - 1], pts: TrackPt[] = [], step = 60;
    let t = +d0 + i * 864e5 + h * 36e5;
    for (let at = 0; at <= total; at += step) { const p = along(coords, m, at).p, v = (32 + 9 * Math.sin(at / 2300)) / 3.6; t += step / v * 1000; pts.push([p[0], p[1], t, null, v]); }
    tracks.push({ id: uid(), name, start: pts[0][2], end: t, pts, km: total / 1000, source: 'gps', sample: true });
  }
  const stops = ['hg', 'qb', 'ym', 'dv', 'lc', 'mp', 'mv', 'dg', 'hg'];
  const trip: Trip = {
    id: uid(), name: 'Vòng Hà Giang 3 ngày', color: '#1c5fa8', createdAt: Date.now(), sample: true,
    stops: stops.map((k): Stop => ({ id: uid(), name: P[k][0], lng: P[k][1], lat: P[k][2], overnight: k === 'dv' || k === 'mv', note: k === 'dv' ? 'Đổ đầy bình trước khi lên Lũng Cú' : undefined })),
    legs: await Promise.all(stops.slice(1).map((k, i) => leg(stops[i], k))),
  };
  const mk = (name: string, cat: Place['cat'], lng: number, lat: number, status: Place['status'], rating: number, note: string, dayN = 0): Place =>
    ({ id: uid(), name, cat, lng, lat, status, rating, note, photos: [], createdAt: Date.now() - 1000 * dayN, visitedAt: status === 'been' ? +d0 + dayN * 864e5 + 12 * 36e5 : undefined, sample: true });
  return {
    trips: [trip], tracks,
    places: [
      mk('Cột cờ Lũng Cú', 'view', 105.31633, 23.36345, 'been', 5, 'Nên lên trước 9 giờ cho vắng.', 1),
      mk('Sky Garden Mã Pì Lèng', 'photo', 105.41194, 23.24071, 'been', 5, 'Nắng chiều chiếu thẳng xuống sông Nho Quế.', 1),
      mk('Cửa hàng xăng dầu Tráng Kìm', 'fuel', 105.03392, 23.06534, 'been', 4, 'Đổ ở đây rồi hãy lên Yên Minh.', 0),
      mk('Mã Pì Lèng Ecolodge', 'hotel', 105.418, 23.2272, 'want', 0, 'Lần sau thử ngủ ở đây, gọi hỏi phòng trước.'),
    ],
  };
}

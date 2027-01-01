import type { Fix, Track, TrackPt } from './types';
import { dist } from './geo';

export interface Rec {
  on: boolean; paused: boolean; sim: boolean; start: number; pts: TrackPt[]; km: number;
  breaks?: number[];
  /** Vừa bấm Tiếp tục, chưa nhận điểm nào. */
  resumed?: boolean;
}

const MIN_STEP_METERS = 8;
const MAX_METERS_PER_SECOND = 56;
const RESUME_GAP_METERS = 50;

/** Thêm một vị trí vào hành trình. Trả về đúng đối tượng cũ nếu vị trí bị bỏ qua. */
export function appendFix(rec: Rec, fix: Fix): Rec {
  const point: TrackPt = [fix.lng, fix.lat, fix.t, fix.ele, fix.speed];
  const last = rec.pts[rec.pts.length - 1];
  if (!last) return { ...rec, pts: [point], resumed: false };
  const meters = dist(last, point), seconds = (fix.t - last[2]) / 1000;
  if (seconds <= 0) return rec;
  if (rec.resumed && meters > RESUME_GAP_METERS)
    return { ...rec, pts: [...rec.pts, point], breaks: [...rec.breaks ?? [], rec.pts.length], resumed: false };
  if (meters < MIN_STEP_METERS || meters / seconds >= MAX_METERS_PER_SECOND) return rec;
  return { ...rec, pts: [...rec.pts, point], km: rec.km + meters / 1000, resumed: false };
}

export function toTrack(rec: Rec): Track {
  return {
    // id cố định theo giờ xuất phát: lưu lại lần nữa sau sự cố sẽ ghi đè chứ không tạo bản thứ hai
    id: 'rec' + rec.start.toString(36),
    name: `${rec.sim ? 'Chạy thử' : 'Hành trình'} ${new Date(rec.start).toLocaleDateString('vi-VN')}`,
    start: rec.pts[0][2], end: rec.pts[rec.pts.length - 1][2],
    pts: rec.pts, breaks: rec.breaks, km: rec.km, source: rec.sim ? 'sim' : 'gps',
  };
}

/** Cắt hành trình thành các đoạn liền mạch, tách ở những chỗ xe di chuyển trong lúc tạm dừng. */
export function segments({ pts, breaks = [] }: { pts: TrackPt[]; breaks?: number[] }): TrackPt[][] {
  const bounds = [0, ...breaks, pts.length];
  return bounds.slice(1).map((end, i) => pts.slice(bounds[i], end)).filter(segment => segment.length > 1);
}

export const isRealRide = (track: Track) => track.source !== 'sim';

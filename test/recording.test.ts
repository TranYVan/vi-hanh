import { describe, expect, it } from 'vitest';
import { appendFix, segments, toTrack, type Rec } from '../src/lib/recording';
import { measure } from '../src/lib/geo';
import { stats } from '../src/lib/recap';
import { toGpx, toKml } from '../src/lib/share';
import type { Fix } from '../src/lib/types';

const START = 1_800_000_000_000;
const METERS_PER_DEGREE = 110_574;
const fix = (meters: number, seconds: number): Fix => ({ lng: 105, lat: 21 + meters / METERS_PER_DEGREE, t: START + seconds * 1000, acc: 5, ele: null, speed: 10, heading: 0 });
const empty: Rec = { on: true, paused: false, sim: false, start: START, pts: [], km: 0 };
const record = (rec: Rec, fixes: Fix[]) => fixes.reduce(appendFix, rec);

describe('ghi hành trình', () => {
  it('cộng quãng đường, bỏ điểm đứng yên và điểm nhảy vô lý', () => {
    const rec = record(empty, [fix(0, 0), fix(3, 1), fix(100, 10), fix(5000, 11), fix(200, 20)]);
    expect(rec.pts).toHaveLength(3);
    expect(rec.km).toBeCloseTo(0.2, 2);
  });
  it('di chuyển lúc tạm dừng thì không cộng km và không nối đường', () => {
    const before = record(empty, [fix(0, 0), fix(100, 10)]);
    const rec = record({ ...before, resumed: true }, [fix(3100, 400), fix(3200, 410)]);
    expect(rec.km).toBeCloseTo(0.2, 2);
    expect(rec.breaks).toEqual([2]);
    expect(segments(rec).map(segment => segment.length)).toEqual([2, 2]);
    expect(rec.resumed).toBe(false);
  });
  it('tiếp tục ngay tại chỗ dừng thì đường vẫn liền', () => {
    const before = record(empty, [fix(0, 0), fix(100, 10)]);
    const rec = record({ ...before, resumed: true }, [fix(102, 300), fix(120, 302)]);
    expect(rec.breaks).toBeUndefined();
    expect(segments(rec)).toHaveLength(1);
  });
  it('chỗ đứt đoạn được giữ trong số liệu, KML và GPX', () => {
    const rec = record({ ...record(empty, [fix(0, 0), fix(100, 10)]), resumed: true }, [fix(3100, 70), fix(3200, 80)]);
    const track = toTrack(rec);
    expect(measure(track.pts, track.breaks).at(-1)).toBeCloseTo(200, -1);
    expect(stats([track], []).hours * 3600).toBeCloseTo(20);
    expect(toGpx(track).match(/<trkseg>/g)).toHaveLength(2);
    expect(toKml('x', { tracks: [track] }).match(/<LineString>/g)).toHaveLength(2);
  });
  it('lưu lại cùng một hành trình thì giữ nguyên id', () => {
    const rec = record(empty, [fix(0, 0), fix(100, 10)]);
    expect(toTrack(appendFix(rec, fix(200, 20))).id).toBe(toTrack(rec).id);
  });
});

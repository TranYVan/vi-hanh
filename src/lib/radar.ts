import type { Fix, LngLat, Poi } from './types';
import { angleDiff, bearing, dist } from './geo';
import { fold } from './text';

const ANNOUNCE_METERS = 700;
const AHEAD_DEGREES = 60;
const SAME_PLACE_METERS = 300;
const MIN_SCORE = 2;

const position = (poi: Poi): LngLat => [poi.lng, poi.lat];
const nameKey = (poi: Poi) => `${poi.cat}/${fold(poi.name).replace(/[^\p{L}\p{N}]/gu, '')}`;
const isSamePlace = (a: Poi, b: Poi) => a.id === b.id || (nameKey(a) === nameKey(b) && dist(position(a), position(b)) < SAME_PLACE_METERS);

/** Một quán thường có vài bản ghi trên OpenStreetMap; giữ bản nhiều thông tin nhất. */
export function dropDuplicates(pois: Poi[]): Poi[] {
  const kept = new Map<string, Poi[]>();
  for (const poi of [...pois].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))) {
    const key = nameKey(poi), sameName = kept.get(key) ?? [];
    if (!sameName.some(other => isSamePlace(other, poi))) kept.set(key, [...sameName, poi]);
  }
  return [...kept.values()].flat();
}

/** Điểm đáng báo nhất ở gần phía trước xe, theo thứ tự ưu tiên sẵn có của danh sách. */
export function pickAnnouncement(pois: Poi[], fix: Fix, told: Poi[]): Poi | undefined {
  const here: LngLat = [fix.lng, fix.lat];
  return pois.find(poi => (poi.score ?? 0) >= MIN_SCORE
    && dist(here, position(poi)) <= ANNOUNCE_METERS
    && (fix.heading == null || angleDiff(fix.heading, bearing(here, position(poi))) <= AHEAD_DEGREES)
    && !told.some(other => isSamePlace(other, poi)));
}

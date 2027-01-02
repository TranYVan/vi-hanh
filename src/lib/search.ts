import type { Place, Poi } from './types';
import { dist } from './geo';
import { fold, nameKey } from './text';

/** Kết quả là tỉnh, thành, xã, làng; `placeType` là giá trị thẻ place của OpenStreetMap. */
export interface Settlement extends Poi { placeType: string }

const MAX_SETTLEMENTS = 5;
const SAME_PLACE_METERS = 100;
const PLACE_TYPES = ['city', 'town', 'municipality', 'village', 'suburb', 'quarter', 'hamlet'];
const compact = (s: string) => fold(s).replace(/\s+/g, '');

/** Đưa địa danh khớp tên lên trước đường và hàng quán: "dong van" là tìm Đồng Văn, không phải đường Phạm Văn Đồng. */
export function rankResults<T extends Poi>(query: string, settlements: Settlement[], others: T[]): (Settlement | T)[] {
  const words = fold(query).split(/\s+/).filter(Boolean), exact = compact(query);
  const typeRank = (s: Settlement) => { const i = PLACE_TYPES.indexOf(s.placeType); return i < 0 ? PLACE_TYPES.length : i; };
  const matching = settlements
    .filter(s => compact(s.name) === exact || words.every(word => fold(s.name).split(/\s+/).includes(word)))
    .sort((a, b) => Number(compact(b.name) === exact) - Number(compact(a.name) === exact) || typeRank(a) - typeRank(b))
    .slice(0, MAX_SETTLEMENTS);
  const shown = new Set(matching.map(s => s.id));
  return [...matching, ...others.filter(p => !shown.has(p.id))];
}

/** Địa điểm đã lưu trùng với điểm vừa tìm: cùng tên và nằm sát nhau. Không so loại, vì người dùng có thể đã chọn loại khác. */
export function findSavedPlace(poi: Poi, places: Place[]): Place | undefined {
  const key = nameKey(poi.name), distance = (place: Place) => dist([poi.lng, poi.lat], [place.lng, place.lat]);
  return places
    .filter(place => key && nameKey(place.name) === key && distance(place) <= SAME_PLACE_METERS)
    .sort((a, b) => distance(a) - distance(b))[0];
}

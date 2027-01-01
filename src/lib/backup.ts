import type { Place, Settings, Track, Trip } from './types';
import { base64ToBlob, blobToBase64 } from './blob';

const APP = 'vi-hanh', VERSION = 1;

export interface BackupData { places: Place[]; trips: Trip[]; tracks: Track[]; settings: Settings }
type Photo = { type: string; data: string };

export async function createBackup({ places, trips, tracks, settings }: BackupData): Promise<Blob> {
  const encodedPlaces = await Promise.all(places.map(async place => ({
    ...place,
    photos: await Promise.all(place.photos.map(async (photo): Promise<Photo> => ({ type: photo.type, data: await blobToBase64(photo) }))),
  })));
  return new Blob([JSON.stringify({ app: APP, version: VERSION, exportedAt: new Date().toISOString(), places: encodedPlaces, trips, tracks, settings })], { type: 'application/json' });
}

const isPosition = (x: any) => Number.isFinite(x?.lat) && Number.isFinite(x?.lng);
const isPlace = (x: any) => typeof x?.id === 'string' && typeof x.name === 'string' && isPosition(x) && Array.isArray(x.photos);
const isTrip = (x: any) => typeof x?.id === 'string' && typeof x.name === 'string' && Array.isArray(x.legs) && Array.isArray(x.stops) && x.stops.every(isPosition);
const isTrack = (x: any) => typeof x?.id === 'string' && typeof x.name === 'string' && Array.isArray(x.pts) && x.pts.length > 1;

export function readBackup(text: string): BackupData {
  let file: any;
  try { file = JSON.parse(text); } catch { throw new Error('File này không đọc được.'); }
  if (file?.app !== APP) throw new Error('File này không phải bản sao lưu của Vi Hành.');
  if (file.version > VERSION) throw new Error('File được tạo từ bản Vi Hành mới hơn. Hãy cập nhật app rồi nhập lại.');
  const isValid = [[file.places, isPlace], [file.trips, isTrip], [file.tracks, isTrack]]
    .every(([list, check]) => Array.isArray(list) && list.every(check));
  if (!isValid) throw new Error('Bản sao lưu bị hỏng hoặc thiếu dữ liệu.');
  return {
    places: file.places.map((place: Place & { photos: unknown }) => ({ ...place, photos: (place.photos as unknown as Photo[]).map(photo => base64ToBlob(photo.data, photo.type)) })),
    trips: file.trips, tracks: file.tracks, settings: file.settings,
  };
}

/** Chỉ thêm những mục chưa có, để bản sao lưu cũ không ghi đè dữ liệu mới hơn trên máy. */
export const missingFrom = <T extends { id: string }>(current: T[], incoming: T[]) => {
  const ids = new Set(current.map(item => item.id));
  return incoming.filter(item => !ids.has(item.id));
};

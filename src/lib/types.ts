export type LngLat = [number, number];
export type Cat = 'view' | 'photo' | 'food' | 'cafe' | 'hotel' | 'fuel' | 'repair';

export const CATS: Record<Cat, { label: string; color: string }> = {
  view: { label: 'Ngắm cảnh', color: '#1f7a4d' },
  photo: { label: 'Chụp hình', color: '#7a3fb0' },
  food: { label: 'Quán ăn', color: '#d7263d' },
  cafe: { label: 'Cafe võng', color: '#8a5a2b' },
  hotel: { label: 'Khách sạn', color: '#1c5fa8' },
  fuel: { label: 'Cây xăng', color: '#c96a00' },
  repair: { label: 'Sửa xe', color: '#4a5058' },
};
export const CAT_KEYS = Object.keys(CATS) as Cat[];

/** Một điểm tìm thấy trên bản đồ (chưa lưu). */
export interface Poi { id: string; name: string; cat?: Cat; lat: number; lng: number; detail?: string; score?: number }

/** Dữ liệu mở chỉ biết là quán cafe; chỉ gọi là cafe võng khi tên quán nói vậy. */
export const poiLabel = (p: { cat?: Cat; name: string }) => p.cat === 'cafe' && !/võng/i.test(p.name) ? 'Cafe' : p.cat ? CATS[p.cat].label : '';

/** Địa điểm người dùng đã lưu. */
export interface Place {
  id: string; name: string; cat: Cat; lat: number; lng: number;
  status: 'been' | 'want'; rating: number; note: string; photos: Blob[];
  createdAt: number; visitedAt?: number; sample?: boolean;
}

export interface Stop { id: string; name: string; lat: number; lng: number; note?: string; overnight?: boolean }
export interface Leg { mode: 'road' | 'straight'; coords: LngLat[]; km: number; min: number; warn?: string }
export interface Trip { id: string; name: string; color: string; stops: Stop[]; legs: Leg[]; createdAt: number; sample?: boolean }

/** [lng, lat, thời điểm ms, cao độ m | null, tốc độ m/s | null] */
export type TrackPt = [number, number, number, number | null, number | null];
export interface Track {
  id: string; name: string; start: number; end: number; pts: TrackPt[]; km: number;
  /** Vị trí trong `pts` của những điểm không nối với điểm ngay trước nó. */
  breaks?: number[];
  source: 'gps' | 'gpx' | 'sim'; sample?: boolean;
}

export interface Settings {
  radarOn: boolean; radarKm: number; radarCats: Cat[];
  zoneAlerts: boolean; voice: boolean; vehicle: 'moto' | 'moped';
}

export interface Fix { lng: number; lat: number; t: number; acc: number; ele: number | null; speed: number | null; heading: number | null }

export interface Road { coords: LngLat[]; cls: string; speed?: number; dual: boolean; urban?: boolean; name?: string }

export interface Provider {
  name: string;
  /** `near` là null khi đang xem vùng rộng, lúc đó không ưu tiên kết quả gần. */
  search(q: string, near: LngLat | null): Promise<Poi[]>;
  pois(at: LngLat, km: number, cats: Cat[]): Promise<Poi[]>;
  roads(at: LngLat): Promise<import('./roads').RoadIndex>;
  route(a: LngLat, b: LngLat): Promise<Leg>;
}

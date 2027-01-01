import type { Cat } from '../lib/types';

/** Nét vẽ 24×24, dùng chung cho giao diện và ký hiệu trên bản đồ. */
export const CAT_PATH: Record<Cat, string> = {
  view: 'M2 19 9 7l4 6 2-3 7 9zM17 5.5a1.5 1.5 0 1 0 0 .01',
  photo: 'M3 8h4l1.5-2.5h7L17 8h4v11H3zM12 16.5a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6',
  food: 'M3 11h18a9 9 0 0 1-6 8.5V21H9v-1.5A9 9 0 0 1 3 11M9 8c-1.2-1.5 1.2-2.5 0-4M14 8c-1.2-1.5 1.2-2.5 0-4',
  cafe: 'M3 3v18M21 3v18M3 7c4 13 14 13 18 0M6.5 12.5c3 2.5 8 2.5 11 0',
  hotel: 'M3 5v15M3 17h18v3M21 17v-4a3 3 0 0 0-3-3h-7v7M7 12.5a1.8 1.8 0 1 0 0-.01',
  fuel: 'M4 21V4h9v17M3 21h11M6.5 7h4v4h-4zM13 12h2.5v5a1.7 1.7 0 0 0 3.5 0V9l-3-3',
  repair: 'M14.5 6.5a4.5 4.5 0 0 1 6-1l-3 3 .5 2 2 .5 3-3a4.5 4.5 0 0 1-6.5 5L8 21.5 4.5 18l8.5-8.5a4.5 4.5 0 0 1 1.5-3',
};
const P: Record<string, string> = {
  search: 'M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15M16 16l5 5',
  map: 'M9 4 3 6.5v13.5L9 17.5l6 2.5 6-2.5V4l-6 2.5zM9 4v13.5M15 6.5V20',
  route: 'M6 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M18 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M8.5 18.5H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h6.5',
  pin: 'M12 22s7-6.5 7-12.5a7 7 0 1 0-14 0C5 15.5 12 22 12 22M12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5',
  film: 'M3 5h18v14H3zM10 9v6l5-3z',
  layers: 'M12 3 2.5 8 12 13l9.5-5zM3 12.5l9 4.7 9-4.7M3 16.5l9 4.7 9-4.7',
  radar: 'M12 12 18 6M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5',
  locate: 'M12 19a7 7 0 1 0 0-14 7 7 0 0 0 0 14M12 2v3M12 19v3M2 12h3M19 12h3M12 13.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3',
  plus: 'M12 5v14M5 12h14', close: 'M6 6l12 12M18 6 6 18', check: 'M5 12.5l4.5 4.5L19 7',
  share: 'M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6M6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6M8.7 10.7l6.6-4.2M8.7 13.3l6.6 4.2',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6',
  up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', back: 'M15 5l-7 7 7 7',
  pause: 'M8 5v14M16 5v14', play: 'M7 4.5v15l12-7.5z', stop: 'M6 6h12v12H6z',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5',
  star: 'M12 3l2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2 6.4 20.3l1.2-6.3L3 9.6l6.3-.8z',
  gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M8 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5',
};
export function Icon({ n, size = 22, fill }: { n: string; size?: number; fill?: boolean }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[n] ?? CAT_PATH[n as Cat]} /></svg>;
}

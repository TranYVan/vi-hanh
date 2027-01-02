import { parseCoord } from './geo';
import type { Cat, LngLat } from './types';

export type GoogleLink =
  | { kind: 'notGoogleMaps' }
  /** Link rút gọn: phải hỏi Google mới biết đích đến. Trình duyệt không làm được, app điện thoại thì được. */
  | { kind: 'short'; url: string }
  | { kind: 'noPosition' }
  /** Link của một quán nhưng không kèm vị trí. `placeId` là mã của quán ở hệ thập phân. */
  | { kind: 'place'; placeId: string; name: string; detail: string }
  /** `name` rỗng khi link không có tên thật, để người dùng tự đặt. */
  | { kind: 'position'; name: string; lat: number; lng: number; detail: string; cat?: Cat };

const GOOGLE_HOST = /^(?:www\.|maps\.)?google\.(?:com|[a-z]{2}|com?\.[a-z]{2})$/;
const SCHEMELESS_LINK = /^(?:(?:www\.|maps\.)?google\.[a-z.]+|maps\.app\.goo\.gl|goo\.gl)\//i;
const DIRECTIONS_PATH = /^(?:\/maps)?(?:\/u\/\d+)?\/dir(?:\/|$)/;
const PLUS_CODE = /^[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,}(?=[\s,]|$)[\s,]*/;
/** Dạng độ phút giây mà Google đặt cho điểm ghim: 11°43'28.6"N 109°11'37.9"E */
const DEGREES_NAME = /^\d+°[\d\s.,°'"′″]*[NS][\s,]*\d+°[\d\s.,°'"′″]*[EW]$/;

/** Giải mã từng cụm, để một cụm hỏng không làm mất cả tên. */
const decode = (text: string) => text.replace(/\+/g, ' ').replace(/(?:%[0-9a-f]{2})+/gi, run => {
  try { return decodeURIComponent(run); } catch { return run; }
});

function findUrls(text: string): URL[] {
  return text.split(/\s+/).flatMap(word => {
    const start = word.search(/https?:\/\//i);
    // Có dấu của đường dẫn đứng trước nghĩa là link này chỉ là tham số của một link khác.
    const isNested = start > 0 && /[/?=&#%]/.test(word.slice(0, start));
    const bare = word.replace(/^["'“‘(<[]+/, '');
    const link = start >= 0 && !isNested ? word.slice(start) : SCHEMELESS_LINK.test(bare) ? 'https://' + bare : '';
    try { return link ? [new URL(link.replace(/["'”’)>\],.;]+$/, ''))] : []; } catch { return []; }
  });
}

const isShortLink = ({ hostname, pathname }: URL) =>
  hostname === 'maps.app.goo.gl' || (hostname === 'goo.gl' && /^\/maps(?:\/|$)/.test(pathname));
const isGoogleMaps = ({ hostname, pathname }: URL) =>
  GOOGLE_HOST.test(hostname) && (hostname.startsWith('maps.') || /^\/maps(?:\/|$)/.test(pathname));

function findPosition(url: URL): LngLat | null {
  if (DIRECTIONS_PATH.test(url.pathname)) return null;
  // Mở một quán từ kết quả tìm kiếm thì link có thể kèm cả nơi đã tìm trước đó; địa điểm đang mở nằm cuối.
  const marker = [...decode(url.pathname + url.search).matchAll(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/g)].at(-1);
  if (marker) return parseCoord(`${marker[1]},${marker[2]}`);
  const pathText = url.pathname.match(/\/(?:place|search)\/([^/]+)/)?.[1] ?? '';
  return [url.searchParams.get('query'), url.searchParams.get('q'), decode(pathText)]
    .map(text => parseCoord(text ?? '')).find(Boolean) ?? null;
}

function findPlaceId(url: URL): string | null {
  if (DIRECTIONS_PATH.test(url.pathname)) return null;
  const inPath = [...decode(url.pathname).matchAll(/!1s(0x[0-9a-f]+:0x[0-9a-f]+)/gi)].at(-1)?.[1];
  const hex = (inPath ?? url.searchParams.get('ftid') ?? '').match(/^0x[0-9a-f]+:(0x[0-9a-f]+)$/i)?.[1];
  return hex ? BigInt(hex).toString() : url.searchParams.get('cid')?.match(/^\d+$/)?.[0] ?? null;
}

function readName(url: URL): { name: string; detail: string } {
  const full = decode(url.pathname.match(/\/place\/([^/@][^/]*)/)?.[1] ?? url.searchParams.get('q') ?? '').trim();
  if (parseCoord(full) || DEGREES_NAME.test(full)) return { name: '', detail: '' };
  const plusCode = full.match(PLUS_CODE)?.[0] ?? '', rest = full.slice(plusCode.length);
  // "P6H2+QG2, Vĩnh Hải": sau mã là địa chỉ, không phải tên quán.
  if (plusCode.includes(',')) return { name: '', detail: rest };
  const [name, ...address] = rest.split(',');
  return { name: name.trim(), detail: address.join(',').trim() };
}

/** Đọc link Google Maps trong đoạn chữ được dán. Không dùng `@lat,lng` vì đó là tâm màn hình, không phải địa điểm. */
export function parseGoogleLink(text: string): GoogleLink {
  const url = findUrls(text).find(candidate => isShortLink(candidate) || isGoogleMaps(candidate));
  if (!url) return { kind: 'notGoogleMaps' };
  if (isShortLink(url)) return { kind: 'short', url: `https://${url.hostname}${url.pathname}` };
  const position = findPosition(url);
  if (position) return { kind: 'position', ...readName(url), lng: position[0], lat: position[1] };
  const placeId = findPlaceId(url);
  return placeId ? { kind: 'place', placeId, ...readName(url) } : { kind: 'noPosition' };
}

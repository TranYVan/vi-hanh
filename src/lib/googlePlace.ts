import { parseCoord } from './geo';
import { parseGoogleLink, type GoogleLink } from './googleLink';
import { pageText, redirectTarget } from './net';
import type { Cat, LngLat } from './types';

/** Loại địa điểm của Google, ví dụ "pho_restaurant". Loại không có ở đây thì để người dùng tự chọn. */
const GOOGLE_TYPES: [Cat, RegExp][] = [
  ['fuel', /^gas_station$/],
  ['repair', /^(motorcycle|scooter|bicycle|car|auto|tire)_repair|^tire_(shop|service)$/],
  ['hotel', /hotel|motel|hostel|lodge|guest|homestay|holiday_home|vacation_rental|bed_and_breakfast|(^|_)inn$/],
  ['cafe', /(^|_)cafe$|coffee|bubble_tea/],
  ['food', /restaurant|bistro|cafeteria|diner|food_court|snack_bar|(sandwich|noodle|pasta)_shop|steak_house/],
];
export const categoryOfGoogleType = (type: string) => GOOGLE_TYPES.find(([, pattern]) => pattern.test(type))?.[0];

/** Chỉ nhận thông tin đứng ngay cạnh mã của đúng quán này, vì trang còn chứa các toạ độ khác như tâm bản đồ. */
export function readEmbedPage(page: string, placeId: string): { position: LngLat; cat?: Cat } | null {
  const coordinates = page.match(new RegExp(`\\[(-?\\d+(?:\\.\\d+)?),(-?\\d+(?:\\.\\d+)?)\\],"${placeId}"\\]`));
  const position = coordinates && parseCoord(`${coordinates[1]},${coordinates[2]}`);
  if (!position) return null;
  const type = page.match(new RegExp(`"${placeId}"\\][^\\]]*\\][^\\]"]*"gcid:(\\w+)"`))?.[1];
  return { position, cat: type ? categoryOfGoogleType(type) : undefined };
}

/**
 * Hỏi Google những gì link không tự có: đích đến của link rút gọn và vị trí, loại của quán. Chỉ chạy trong app điện thoại.
 * Trang nhúng không phải API chính thức, Google có thể đổi hoặc chặn. Khi đó trả về 'noPosition', không đoán.
 */
export async function resolveGoogleLink(link: GoogleLink): Promise<GoogleLink> {
  const target = link.kind === 'short' ? parseGoogleLink(await redirectTarget(link.url) ?? '') : link;
  if (target.kind !== 'place') return target;
  const { placeId, name, detail } = target;
  const page = await pageText(`https://www.google.com/maps?cid=${placeId}&output=embed`);
  const place = page && readEmbedPage(page, placeId);
  return place ? { kind: 'position', name, detail, lng: place.position[0], lat: place.position[1], cat: place.cat } : { kind: 'noPosition' };
}

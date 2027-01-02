import { parseCoord } from './geo';
import { parseGoogleLink, type GoogleLink } from './googleLink';
import { pageText, redirectTarget } from './net';
import type { LngLat } from './types';

/** Chỉ nhận toạ độ đứng ngay trước mã của đúng quán này, vì trang còn chứa các toạ độ khác như tâm bản đồ. */
export function findEmbedPosition(page: string, placeId: string): LngLat | null {
  const match = page.match(new RegExp(`\\[(-?\\d+(?:\\.\\d+)?),(-?\\d+(?:\\.\\d+)?)\\],"${placeId}"\\]`));
  return match && parseCoord(`${match[1]},${match[2]}`);
}

/**
 * Hỏi Google những gì link không tự có: đích đến của link rút gọn và vị trí của quán. Chỉ chạy trong app điện thoại.
 * Trang nhúng không phải API chính thức, Google có thể đổi hoặc chặn. Khi đó trả về 'noPosition', không đoán.
 */
export async function resolveGoogleLink(link: GoogleLink): Promise<GoogleLink> {
  const target = link.kind === 'short' ? parseGoogleLink(await redirectTarget(link.url) ?? '') : link;
  if (target.kind !== 'place') return target;
  const { placeId, name, detail } = target;
  const page = await pageText(`https://www.google.com/maps?cid=${placeId}&output=embed`);
  const position = page && findEmbedPosition(page, placeId);
  return position ? { kind: 'position', name, detail, lng: position[0], lat: position[1] } : { kind: 'noPosition' };
}

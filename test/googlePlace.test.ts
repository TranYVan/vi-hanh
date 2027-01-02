import { beforeEach, describe, expect, it, vi } from 'vitest';
import { parseGoogleLink } from '../src/lib/googleLink';
import { findEmbedPosition, resolveGoogleLink } from '../src/lib/googlePlace';

const net = vi.hoisted(() => ({ redirectTarget: vi.fn(), pageText: vi.fn() }));
vi.mock('../src/lib/net', () => net);

const SHORT_LINK = 'https://maps.app.goo.gl/f5dbj7jQFzuRCsVY6';
const PLACE_ID = '16338084685864029853';
const DESTINATION = 'https://www.google.com/maps/place/Ti%E1%BB%87m+L%E1%BA%A9u+H%E1%BA%BBm,+V%C4%A9nh+Hy/data=!4m2!3m1!1s0x3170bfbfb1f3e279:0xe2bc89757b2cce9d!18m1!1e1?entry=gps';
// Rút gọn từ trang nhúng thật, giữ cả tâm bản đồ đứng trước vị trí của quán.
const EMBED_PAGE = `initEmbed([[["3562558135295271545","${PLACE_ID}"],"/g/11v5xzxf5p",null,[117246121,1091938592]],[[[3906.573082223927,109.1938592,11.7246121],[0,0,0],null,13.1],null,null,[["0x3170bfbfb1f3e279:0xe2bc89757b2cce9d","Tiệm Lẩu Hẻm, Vĩnh Hy",[11.7246121,109.1938592],"${PLACE_ID}"],"Tiệm Lẩu Hẻm"]]]);`;
const resolve = (text: string) => resolveGoogleLink(parseGoogleLink(text));

beforeEach(() => { net.redirectTarget.mockReset(); net.pageText.mockReset(); });

describe('vị trí trong trang nhúng', () => {
  it('đọc đúng vị trí của quán', () => expect(findEmbedPosition(EMBED_PAGE, PLACE_ID)).toEqual([109.1938592, 11.7246121]));
  it('toạ độ của quán khác thì không nhận', () => expect(findEmbedPosition(EMBED_PAGE, '118566525895105828')).toBeNull());
  it('trang không có quán nào', () => expect(findEmbedPosition('initEmbed([[[120000000,0,0],null,null,13.1]]);', PLACE_ID)).toBeNull());
});

describe('hỏi Google vị trí của link', () => {
  it('link rút gọn của một quán ra đủ tên và vị trí', async () => {
    net.redirectTarget.mockResolvedValue(DESTINATION); net.pageText.mockResolvedValue(EMBED_PAGE);
    expect(await resolve(SHORT_LINK)).toEqual({ kind: 'position', name: 'Tiệm Lẩu Hẻm', detail: 'Vĩnh Hy', lat: 11.7246121, lng: 109.1938592 });
    expect(net.pageText).toHaveBeenCalledExactlyOnceWith(`https://www.google.com/maps?cid=${PLACE_ID}&output=embed`);
  });
  it('link đích có sẵn vị trí thì không tải trang nhúng', async () => {
    net.redirectTarget.mockResolvedValue('https://www.google.com/maps?q=10.91,107.98');
    expect(await resolve(SHORT_LINK)).toMatchObject({ kind: 'position', lat: 10.91, lng: 107.98 });
    expect(net.pageText).not.toHaveBeenCalled();
  });
  it.each([['bị từ chối', null], ['đổi định dạng', '<html></html>']])('trang nhúng %s thì báo không có vị trí', async (_, page) => {
    net.pageText.mockResolvedValue(page);
    expect(await resolve(DESTINATION)).toEqual({ kind: 'noPosition' });
  });
  it('link rút gọn hỏng', async () => {
    net.redirectTarget.mockResolvedValue(null);
    expect(await resolve(SHORT_LINK)).toEqual({ kind: 'notGoogleMaps' });
  });
});

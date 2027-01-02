import { beforeEach, describe, expect, it, vi } from 'vitest';
import { parseGoogleLink } from '../src/lib/googleLink';
import { categoryOfGoogleType, readEmbedPage, resolveGoogleLink } from '../src/lib/googlePlace';

const net = vi.hoisted(() => ({ redirectTarget: vi.fn(), pageText: vi.fn() }));
vi.mock('../src/lib/net', () => net);

const SHORT_LINK = 'https://maps.app.goo.gl/f5dbj7jQFzuRCsVY6';
const PLACE_ID = '16338084685864029853';
const DESTINATION = 'https://www.google.com/maps/place/Ti%E1%BB%87m+L%E1%BA%A9u+H%E1%BA%BBm,+V%C4%A9nh+Hy/data=!4m2!3m1!1s0x3170bfbfb1f3e279:0xe2bc89757b2cce9d!18m1!1e1?entry=gps';
// Rút gọn từ trang nhúng thật, giữ cả tâm bản đồ đứng trước vị trí của quán.
const EMBED_PAGE = `initEmbed([[["3562558135295271545","${PLACE_ID}"],"/g/11v5xzxf5p",null,[117246121,1091938592],null,null,"gcid:bistro"],0,0],[[["1","2"],"/g/x",null,[1,2],null,"gcid:gas_station"]],[[[3906.573082223927,109.1938592,11.7246121],[0,0,0],null,13.1],null,null,[["0x3170bfbfb1f3e279:0xe2bc89757b2cce9d","Tiệm Lẩu Hẻm, Vĩnh Hy",[11.7246121,109.1938592],"${PLACE_ID}"],"Tiệm Lẩu Hẻm"]]]);`;
const resolve = (text: string) => resolveGoogleLink(parseGoogleLink(text));

beforeEach(() => { net.redirectTarget.mockReset(); net.pageText.mockReset(); });

describe('thông tin trong trang nhúng', () => {
  it('đọc đúng vị trí và loại của quán', () => expect(readEmbedPage(EMBED_PAGE, PLACE_ID)).toEqual({ position: [109.1938592, 11.7246121], cat: 'food' }));
  it('không có loại thì vẫn đọc được vị trí', () => {
    const page = EMBED_PAGE.replace(',"gcid:bistro"', '');
    expect(readEmbedPage(page, PLACE_ID)).toEqual({ position: [109.1938592, 11.7246121], cat: undefined });
  });
  it('thông tin của quán khác thì không nhận', () => expect(readEmbedPage(EMBED_PAGE, '118566525895105828')).toBeNull());
  it('trang không có quán nào', () => expect(readEmbedPage('initEmbed([[[120000000,0,0],null,null,13.1]]);', PLACE_ID)).toBeNull());
});

// Các tên loại này lấy từ kết quả thật của Google ở Việt Nam.
describe('loại địa điểm của Google', () => {
  it.each([
    ['fuel', ['gas_station']],
    ['repair', ['motorcycle_repair_shop', 'scooter_repair_shop', 'car_repair', 'auto_repair_shop', 'tire_repair_shop', 'tire_service']],
    ['hotel', ['hotel', 'resort_hotel', 'hostel', 'lodge', 'private_guest_room', 'holiday_home', 'vacation_rental']],
    ['cafe', ['cafe', 'coffee_shop', 'bubble_tea_store']],
    ['food', ['bistro', 'restaurant', 'pho_restaurant', 'hot_pot_restaurant', 'cafeteria', 'sandwich_shop']],
    [undefined, ['pass', 'convenience_store', 'honda_dealer', 'motorcycle_parts_store', 'seafood_wholesaler']],
  ])('%s', (category, types) => { for (const type of types) expect(categoryOfGoogleType(type), type).toBe(category); });
});

describe('hỏi Google vị trí của link', () => {
  it('link rút gọn của một quán ra đủ tên và vị trí', async () => {
    net.redirectTarget.mockResolvedValue(DESTINATION); net.pageText.mockResolvedValue(EMBED_PAGE);
    expect(await resolve(SHORT_LINK)).toEqual({ kind: 'position', name: 'Tiệm Lẩu Hẻm', detail: 'Vĩnh Hy', lat: 11.7246121, lng: 109.1938592, cat: 'food' });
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

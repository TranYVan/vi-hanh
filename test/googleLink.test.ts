import { describe, expect, it } from 'vitest';
import { parseGoogleLink } from '../src/lib/googleLink';

const ADDRESS_BAR = 'https://www.google.com/maps/place/Ti%E1%BB%87m+L%E1%BA%A9u+H%E1%BA%BBm/@11.7260,109.1900,17z/data=!3m1!4b1!4m6!3m5!1s0x3170bfbfb1f3e279:0xe2bc89757b2cce9d!8m2!3d11.7246121!4d109.1938592!16s%2Fg%2F11v5xzxf5p';
const POSITION = 'data=!8m2!3d11.7246121!4d109.1938592';
const place = (name: string) => parseGoogleLink(`https://www.google.com/maps/place/${name}/@11.7,109.1,17z/${POSITION}`);
const kind = (text: string) => parseGoogleLink(text).kind;

describe('vị trí trong link Google Maps', () => {
  it('link từ thanh địa chỉ cho tên và vị trí của quán, không phải tâm màn hình', () => {
    expect(parseGoogleLink(ADDRESS_BAR)).toEqual({ kind: 'position', name: 'Tiệm Lẩu Hẻm', detail: '', lat: 11.7246121, lng: 109.1938592 });
  });
  it('chỉ có @ thì coi như không có vị trí', () => {
    expect(kind('https://www.google.com/maps/@11.7260,109.1900,17z')).toBe('noPosition');
    expect(kind('https://www.google.com/maps/place/Quan/@11.7260,109.1900,17z')).toBe('noPosition');
  });
  it('link kèm nơi đã tìm trước đó thì lấy địa điểm đang mở', () => {
    expect(parseGoogleLink('https://www.google.com/maps/place/Quan/@11,109,17z/data=!4m13!1m7!3m6!1s0x1:0x2!8m2!3d10.5!4d107.5!3m4!1s0x3:0x4!8m2!3d11.7!4d109.2')).toMatchObject({ lat: 11.7, lng: 109.2 });
  });
  it.each([
    'https://www.google.com/maps/search/?api=1&query=10.91,107.98',
    'https://www.google.com/maps/search/?api=1&query=10.91%2C107.98',
    'https://www.google.com/maps?q=10.91,107.98',
    'https://maps.google.com/?q=10.91,107.98',
    'https://www.google.com/maps/search/10.91,+107.98',
    'https://www.google.com/maps/place/10.91,107.98',
  ])('đọc được toạ độ nằm trong %s', link => {
    expect(parseGoogleLink(link)).toEqual({ kind: 'position', name: '', detail: '', lat: 10.91, lng: 107.98 });
  });
  it.each([
    'https://www.google.com/maps/search/?api=1&query=quan+lau',
    'https://www.google.com/maps',
  ])('không đoán khi link không có vị trí: %s', link => { expect(kind(link)).toBe('noPosition'); });
  it('link chỉ đường có nhiều vị trí nên không dùng', () => {
    expect(kind(`https://www.google.com/maps/dir/A/B/@11,109,10z/${POSITION}`)).toBe('noPosition');
    expect(kind('https://www.google.com/maps/dir/?api=1&destination=10.91,107.98&q=10.91,107.98')).toBe('noPosition');
  });
  it('bỏ toạ độ ngoài phạm vi', () => {
    expect(kind('https://www.google.com/maps/place/Quan/data=!3d91.5!4d109.1')).toBe('noPosition');
    expect(kind('https://www.google.com/maps/place/Quan/data=!3d11.5!4d181')).toBe('noPosition');
    expect(kind('https://www.google.com/maps?q=10.91,190')).toBe('noPosition');
  });
});

describe('nhận ra link', () => {
  it('link rút gọn', () => {
    expect(kind('https://maps.app.goo.gl/BVE1TqNPAQUWqmxj8')).toBe('short');
    expect(kind('https://goo.gl/maps/abc123')).toBe('short');
    expect(kind('maps.app.goo.gl/BVE1TqNPAQUWqmxj8')).toBe('short');
    expect(kind('https://goo.gl/abc123')).toBe('notGoogleMaps');
    expect(parseGoogleLink('http://maps.app.goo.gl/BVE1TqNPAQUWqmxj8?g_st=ac')).toEqual({ kind: 'short', url: 'https://maps.app.goo.gl/BVE1TqNPAQUWqmxj8' });
  });
  it('link nằm giữa chữ khác, kể cả khi bị dính vào chữ trước', () => {
    expect(kind('Tiệm Lẩu Hẻm\nhttps://maps.app.goo.gl/f5dbj7jQFzuRCsVY6 nhé')).toBe('short');
    expect(kind('Tiệm Lẩu Hẻmhttps://maps.app.goo.gl/f5dbj7jQFzuRCsVY6')).toBe('short');
    expect(parseGoogleLink(`Ghé đây (${ADDRESS_BAR}), ngon lắm`)).toMatchObject({ kind: 'position', name: 'Tiệm Lẩu Hẻm' });
    expect(parseGoogleLink('ở đây: https://maps.google.com/?q=10.91,107.98.')).toMatchObject({ lat: 10.91, lng: 107.98 });
  });
  it.each(['www.google.com/maps', 'google.com/maps', 'maps.google.com', 'maps.google.com/maps', 'google.com.vn/maps', 'www.google.co.uk/maps', 'maps.google.de'])('nhận tên miền %s', host => {
    for (const scheme of ['https://', 'http://', '']) expect(kind(`${scheme}${host}/place/Quan/${POSITION}`)).toBe('position');
  });
  it.each([
    `https://google.com.evil.com/maps/place/Quan/${POSITION}`,
    `https://www.google.com@evil.com/maps/place/Quan/${POSITION}`,
    `https://evilgoogle.com/maps/place/Quan/${POSITION}`,
    'https://evil.com/?u=google.com/maps',
    'evil.com/?u=google.com/maps',
    `https://evil.com/?u=https://google.com/maps/place/Quan/${POSITION}`,
    `evil.com/?u=https://google.com/maps/place/Quan/${POSITION}`,
    'https://www.google.com/search?q=10.91,107.98',
    'https://www.google.com/mapsfake?q=10.91,107.98',
    'https://maps.app.goo.gl.evil.com/abc',
    'https://', 'dong van', 'google maps', '',
  ])('không nhận "%s"', text => { expect(kind(text)).toBe('notGoogleMaps'); });
});

describe('tên trong link', () => {
  it('tách địa chỉ khỏi tên', () => {
    expect(place('Ti%E1%BB%87m+L%E1%BA%A9u+H%E1%BA%BBm,+V%C4%A9nh+Hy,+Kh%C3%A1nh+H%C3%B2a')).toMatchObject({ name: 'Tiệm Lẩu Hẻm', detail: 'Vĩnh Hy, Khánh Hòa' });
  });
  it('bỏ plus code ở đầu', () => {
    expect(place('P6H2%2BQG2+Chill+in+V%C4%A9nh+Hy,+Vinh+Hy')).toMatchObject({ name: 'Chill in Vĩnh Hy', detail: 'Vinh Hy' });
    expect(place('WX8P%2BWCR+Petrolimex')).toMatchObject({ name: 'Petrolimex' });
  });
  it('để trống khi tên chỉ là plus code hoặc toạ độ', () => {
    expect(place('P6H2%2BQG2')).toMatchObject({ name: '', detail: '' });
    expect(place('P6H2%2BQG2,+V%C4%A9nh+H%E1%BA%A3i,+Kh%C3%A1nh+H%C3%B2a')).toMatchObject({ name: '', detail: 'Vĩnh Hải, Khánh Hòa' });
    expect(place('11.7246121,109.1938592')).toMatchObject({ name: '', detail: '' });
    expect(place('11%C2%B043\'28.6%22N+109%C2%B011\'37.9%22E')).toMatchObject({ name: '', detail: '' });
    expect(place('')).toMatchObject({ name: '', detail: '' });
  });
  it('giữ dấu cộng, dấu gạch chéo và chữ có dấu chưa mã hoá', () => {
    expect(place('24%2F7+Cafe+%2B+B%C3%A1nh')).toMatchObject({ name: '24/7 Cafe + Bánh' });
    expect(place('Tiệm+Lẩu+Hẻm')).toMatchObject({ name: 'Tiệm Lẩu Hẻm' });
  });
  it('mã hoá hỏng không làm lỗi, phần còn lại vẫn đọc được', () => {
    expect(place('L%E1%BA%A9u+100%+%E1%BA')).toMatchObject({ kind: 'position', name: 'Lẩu 100% %E1%BA' });
  });
});

describe('link của một quán nhưng không kèm vị trí', () => {
  const PLACE = { kind: 'place', placeId: '118566525895105828', name: 'Chill in Vĩnh Hy' };
  const FEATURE = '0x3170bf0042d4bff3:0x1a53ba08a3add24';
  it.each([
    `https://www.google.com/maps/place/P6H2%2BQG2+Chill+in+V%C4%A9nh+Hy,+Vinh+Hy/data=!4m2!3m1!1s${FEATURE}!18m1!1e1?entry=gps`,
    `https://maps.google.com/?q=Chill+in+V%C4%A9nh+Hy,+Vinh+Hy&ftid=${FEATURE}`,
    'https://www.google.com/maps?q=Chill+in+V%C4%A9nh+Hy&cid=118566525895105828',
  ])('đọc được tên và mã quán trong %s', link => {
    expect(parseGoogleLink(link)).toMatchObject(PLACE);
  });
  it('tách tên quán khỏi địa chỉ', () => {
    expect(parseGoogleLink('https://www.google.com/maps/place/Ti%E1%BB%87m+L%E1%BA%A9u+H%E1%BA%BBm,+V%C4%A9nh+Hy,+V%C4%A9nh+H%E1%BA%A3i/data=!4m2!3m1!1s0x3170bfbfb1f3e279:0xe2bc89757b2cce9d!18m1!1e1?utm_source=mstt_1'))
      .toEqual({ kind: 'place', placeId: '16338084685864029853', name: 'Tiệm Lẩu Hẻm', detail: 'Vĩnh Hy, Vĩnh Hải' });
  });
  it('link chỉ đường không phải link của một quán', () => {
    expect(kind(`https://www.google.com/maps/dir//Quan/data=!4m2!1m1!1s${FEATURE}`)).toBe('noPosition');
  });
  it('mã quán sai dạng thì coi như không có', () => {
    expect(kind('https://www.google.com/maps?cid=abc')).toBe('noPosition');
  });
});

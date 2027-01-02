import { beforeEach, describe, expect, it, vi } from 'vitest';
import { parseGoogleLink } from '../src/lib/googleLink';
import { redirectTarget } from '../src/lib/net';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true }, CapacitorHttp: { get } }));
vi.mock('../src/lib/db', () => ({ cacheGet: vi.fn(), cachePut: vi.fn() }));

const SHORT_LINK = 'https://maps.app.goo.gl/f5dbj7jQFzuRCsVY6';
beforeEach(() => { get.mockReset(); });

describe('đích đến của link rút gọn', () => {
  it('đọc header Location mà không tải trang đích', async () => {
    get.mockResolvedValue({ status: 302, headers: { location: 'https://www.google.com/maps?q=10.91,107.98' } });
    expect(parseGoogleLink(await redirectTarget(SHORT_LINK) ?? '')).toMatchObject({ kind: 'position', lat: 10.91, lng: 107.98 });
    expect(get).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ url: SHORT_LINK, disableRedirects: true }));
  });
  it('tên header viết hoa hay thường đều đọc được', async () => {
    get.mockResolvedValue({ status: 302, headers: { Location: 'https://www.google.com/maps/place/Quan' } });
    expect(await redirectTarget(SHORT_LINK)).toBe('https://www.google.com/maps/place/Quan');
  });
  it.each([404, 200])('mã %i thì coi như link hỏng', async status => {
    get.mockResolvedValue({ status, headers: {} });
    expect(await redirectTarget(SHORT_LINK)).toBeNull();
  });
  it('mất mạng thì báo lỗi, không coi là link hỏng', async () => {
    get.mockRejectedValue(new Error('offline'));
    await expect(redirectTarget(SHORT_LINK)).rejects.toThrow('offline');
  });
});

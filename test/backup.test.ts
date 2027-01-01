import { describe, expect, it } from 'vitest';
import { createBackup, missingFrom, readBackup, type BackupData } from '../src/lib/backup';

const data: BackupData = {
  places: [{ id: 'p', name: 'Cột cờ Lũng Cú', cat: 'view', lat: 23.36, lng: 105.31, status: 'been', rating: 5, note: 'Lên sớm', photos: [new Blob([new Uint8Array([0, 255, 128])], { type: 'image/jpeg' })], createdAt: 1 }],
  trips: [{ id: 't', name: 'Hà Giang', color: '#fff', stops: [{ id: 's', name: 'A', lat: 22, lng: 105 }], legs: [], createdAt: 1 }],
  tracks: [{ id: 'k', name: 'Ngày 1', start: 1, end: 2, pts: [[105, 22, 1, null, null], [105, 23, 2, null, null]], breaks: [1], km: 1, source: 'gps' }],
  settings: { radarOn: true, radarKm: 3, radarCats: ['food'], zoneAlerts: true, voice: false, vehicle: 'moto' },
};

describe('sao lưu', () => {
  it('xuất rồi nhập lại giữ nguyên dữ liệu và ảnh', async () => {
    const restored = readBackup(await (await createBackup(data)).text());
    expect({ ...restored, places: [] }).toEqual({ ...data, places: [] });
    const [photo] = restored.places[0].photos;
    expect(photo.type).toBe('image/jpeg');
    expect([...new Uint8Array(await photo.arrayBuffer())]).toEqual([0, 255, 128]);
  });
  it.each([
    ['không phải JSON', 'abc', /không đọc được/],
    ['JSON của app khác', '{"app":"khac"}', /không phải bản sao lưu/],
    ['bản mới hơn', '{"app":"vi-hanh","version":2}', /cập nhật app/],
    ['thiếu dữ liệu', '{"app":"vi-hanh","version":1,"places":[{"id":"x"}],"trips":[],"tracks":[]}', /bị hỏng/],
  ])('từ chối file %s', (_, text, message) => { expect(() => readBackup(text)).toThrow(message); });
  it('chỉ thêm mục chưa có', () => {
    expect(missingFrom([{ id: 'a', name: 'mới' }], [{ id: 'a', name: 'cũ' }, { id: 'b', name: 'b' }])).toEqual([{ id: 'b', name: 'b' }]);
  });
});

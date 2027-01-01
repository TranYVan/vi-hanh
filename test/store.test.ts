import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Track } from '../src/lib/types';

const db = vi.hoisted(() => ({ put: vi.fn(), putAll: vi.fn(), kvDel: vi.fn(), kvPut: vi.fn(), kvGet: vi.fn() }));
vi.mock('../src/lib/db', () => db);
vi.mock('../src/lib/native', () => ({ alertUser: vi.fn(), simulate: vi.fn(), watchGps: vi.fn() }));
const store = await import('../src/lib/store');

const pts: Track['pts'] = [[105, 21, 1000, null, 10], [105, 21.01, 100_000, null, 10]];
const startRecording = () => store.set({ tracks: [], notices: [], rec: { on: true, paused: false, sim: false, start: 1000, pts, km: 1.1 } });

beforeEach(() => {
  vi.useFakeTimers(); vi.resetAllMocks();
  for (const method of Object.values(db)) method.mockResolvedValue(undefined);
  startRecording();
});

describe('kết thúc hành trình', () => {
  it('lưu xong mới xoá bản nháp', async () => {
    await store.endRec(true);
    expect(db.put.mock.invocationCallOrder[0]).toBeLessThan(db.kvDel.mock.invocationCallOrder[0]);
    expect(store.get().tracks).toHaveLength(1);
    expect(store.get().rec.on).toBe(false);
  });
  it('lưu lỗi thì giữ nguyên hành trình và bản nháp', async () => {
    db.put.mockRejectedValue(new Error('QuotaExceededError'));
    await store.endRec(true);
    expect(db.kvDel).not.toHaveBeenCalled();
    expect(store.get().rec).toMatchObject({ on: true, paused: true, pts });
    expect(store.get().notices[0].title).toBe('Chưa lưu được vào máy');
  });
  it('bấm hai lần chỉ lưu một lần', async () => {
    await Promise.all([store.endRec(true), store.endRec(true)]);
    expect(db.put).toHaveBeenCalledTimes(1);
  });
});

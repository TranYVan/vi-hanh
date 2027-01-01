import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SpeechQueue } from '../src/lib/speech';

const settle = () => vi.advanceTimersByTimeAsync(0);
let spoken: string[], finishCurrent: () => void, queue: SpeechQueue;
beforeEach(() => {
  vi.useFakeTimers();
  spoken = [];
  queue = new SpeechQueue(text => { spoken.push(text); return new Promise<void>(resolve => { finishCurrent = resolve; }); }, 15000);
});

describe('hàng đợi giọng đọc', () => {
  it('radar không cắt ngang cảnh báo tốc độ', async () => {
    queue.say('tốc độ', 'urgent'); queue.say('quán ăn', 'normal'); await settle();
    expect(spoken).toEqual(['tốc độ']);
    finishCurrent(); await settle();
    expect(spoken).toEqual(['tốc độ', 'quán ăn']);
  });
  it('cảnh báo tốc độ cắt ngang radar', async () => {
    queue.say('quán ăn', 'normal'); queue.say('tốc độ', 'urgent'); await settle();
    expect(spoken).toEqual(['quán ăn', 'tốc độ']);
  });
  it('hai cảnh báo khẩn được đọc lần lượt, câu radar đang chờ thì bỏ', async () => {
    queue.say('khu dân cư', 'urgent'); queue.say('quán ăn', 'normal'); queue.say('quá tốc độ', 'urgent');
    finishCurrent(); await settle(); finishCurrent(); await settle();
    expect(spoken).toEqual(['khu dân cư', 'quá tốc độ']);
  });
  it('câu không bao giờ báo đọc xong cũng không làm kẹt hàng đợi', async () => {
    queue.say('một', 'urgent'); queue.say('hai', 'urgent');
    await vi.advanceTimersByTimeAsync(15000);
    expect(spoken).toEqual(['một', 'hai']);
  });
});

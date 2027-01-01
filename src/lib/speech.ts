export type SpeechPriority = 'urgent' | 'normal';

/**
 * Đọc lần lượt từng câu. Câu khẩn (tốc độ, khu dân cư) cắt ngang câu thường (radar),
 * còn câu thường không bao giờ cắt ngang câu nào.
 */
export class SpeechQueue {
  private waiting: { text: string; priority: SpeechPriority }[] = [];
  private current: { priority: SpeechPriority; finish: () => void } | null = null;

  /** `play` phải tự dừng câu đang đọc dở trước khi đọc câu mới. */
  constructor(private play: (text: string) => Promise<unknown>, private timeoutMs = 15000) {}

  say(text: string, priority: SpeechPriority) {
    // câu thường còn đang chờ thì đã cũ: thông báo trên màn hình vẫn còn, không cần đọc nữa
    this.waiting = [...this.waiting.filter(item => item.priority === 'urgent'), { text, priority }];
    if (!this.current) this.playAll();
    else if (priority === 'urgent' && this.current.priority === 'normal') this.current.finish();
  }

  private async playAll() {
    for (let item = this.waiting.shift(); item; item = this.waiting.shift()) {
      const { text, priority } = item;
      await new Promise<void>(resolve => {
        // Android không trả lời khi câu bị cắt ngang, và trình duyệt đôi khi quên báo đã đọc xong
        const timer = setTimeout(resolve, this.timeoutMs);
        const finish = () => { clearTimeout(timer); resolve(); };
        this.current = { priority, finish };
        this.play(text).then(finish, finish);
      });
    }
    this.current = null;
  }
}

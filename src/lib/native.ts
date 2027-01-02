import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { BackgroundGeolocationPlugin } from '@capacitor-community/background-geolocation';
import { LocalNotifications } from '@capacitor/local-notifications';
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { Share } from '@capacitor/share';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import type { Fix, LngLat } from './types';
import { along, bearing, measure } from './geo';
import { blobToBase64 } from './blob';
import { SpeechQueue, type SpeechPriority } from './speech';

export const isNative = Capacitor.isNativePlatform();
const BG = registerPlugin<BackgroundGeolocationPlugin>('BackgroundGeolocation');
const SharedText = registerPlugin<{ addListener(event: 'sharedText', listener: (data: { text: string }) => void): Promise<PluginListenerHandle> }>('SharedText');

/** Nhận đoạn chữ được chia sẻ từ app khác, kể cả lần chia sẻ vừa mở app lên. Hiện chỉ có trên Android. */
export function onSharedText(listener: (text: string) => void): () => void {
  if (!Capacitor.isPluginAvailable('SharedText')) return () => {};
  const handle = SharedText.addListener('sharedText', ({ text }) => listener(text));
  return () => { handle.then(h => h.remove()); };
}

/** Theo dõi vị trí. Trên app điện thoại chạy cả khi tắt màn hình; trên web chỉ khi trang đang mở. */
export async function watchGps(cb: (f: Fix) => void, fail: (m: string) => void): Promise<() => void> {
  if (isNative) {
    await LocalNotifications.requestPermissions().catch(() => {});
    const id = await BG.addWatcher({ backgroundTitle: 'Vi Hành đang ghi hành trình', backgroundMessage: 'Vẫn ghi đường đi và báo khu dân cư khi tắt màn hình.', requestPermissions: true, stale: false, distanceFilter: 5 }, (l, e) => {
      if (e) { fail(e.code === 'NOT_AUTHORIZED' ? 'Chưa có quyền vị trí. Mở Cài đặt và chọn Luôn cho phép.' : e.message); if (e.code === 'NOT_AUTHORIZED') BG.openSettings(); return; }
      if (l) cb({ lng: l.longitude, lat: l.latitude, t: l.time ?? Date.now(), acc: l.accuracy, ele: l.altitude, speed: l.speed, heading: l.bearing });
    });
    return () => { BG.removeWatcher({ id }); };
  }
  if (!navigator.geolocation) { fail('Trình duyệt này không có định vị.'); return () => {}; }
  let got = false;
  const id = navigator.geolocation.watchPosition(
    ({ coords: c, timestamp }) => { got = true; cb({ lng: c.longitude, lat: c.latitude, t: timestamp, acc: c.accuracy, ele: c.altitude, speed: c.speed, heading: c.heading == null || isNaN(c.heading) ? null : c.heading }); },
    // đã có vị trí rồi thì mất GPS thoáng qua (hầm, tán cây) không cần báo
    e => (e.code === 1 || !got) && fail(e.code === 1 ? 'Chưa có quyền vị trí. Hãy cho phép trong trình duyệt rồi thử lại.' : 'Chưa bắt được GPS. Ra chỗ thoáng rồi thử lại.'),
    { enableHighAccuracy: true, maximumAge: 1000, timeout: 30000 });
  let lock: any;
  const hold = async () => { try { lock = await (navigator as any).wakeLock?.request('screen'); } catch { /* pin yếu */ } };
  const back = () => { if (document.visibilityState === 'visible') hold(); };
  hold(); document.addEventListener('visibilitychange', back);
  return () => { navigator.geolocation.clearWatch(id); lock?.release?.(); document.removeEventListener('visibilitychange', back); };
}

/** Chạy giả lập dọc một đường để thử cảnh báo mà không cần ra đường. */
export function simulate(coords: LngLat[], cb: (f: Fix) => void, done: () => void, paused: () => boolean, speedup = 15, kmh = 44): () => void {
  const m = measure(coords), total = m[m.length - 1];
  // lùi giờ xuất phát để hành trình chạy thử không kết thúc ở tương lai
  let at = 0, t = Date.now() - total / (kmh / 3.6) * 1000;
  const id = setInterval(() => {
    if (paused()) return;
    // thỉnh thoảng vượt tốc độ để thấy cảnh báo
    const v = (kmh + 14 * Math.sin(at / 1500)) / 3.6, dt = 0.25 * speedup;
    at += v * dt; t += dt * 1000;
    const { p } = along(coords, m, at), q = along(coords, m, at + 15).p;
    cb({ lng: p[0], lat: p[1], t, acc: 5, ele: null, speed: v, heading: at + 1 < total ? bearing(p, q) : null });
    if (at >= total) { clearInterval(id); done(); }
  }, 250);
  return () => clearInterval(id);
}

function speak(text: string): Promise<void> {
  if (isNative) return TextToSpeech.speak({ text, lang: 'vi-VN', category: 'playback' });
  if (!('speechSynthesis' in window)) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'vi-VN'; u.onend = () => resolve(); u.onerror = reject;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  });
}
const speech = new SpeechQueue(speak);

let nid = 1;
export async function alertUser(title: string, body: string, voice: boolean, priority: SpeechPriority) {
  navigator.vibrate?.([120, 60, 120]);
  if (isNative && document.visibilityState !== 'visible')
    LocalNotifications.schedule({ notifications: [{ id: nid = (nid % 1000) + 1, title, body }] }).catch(() => {});
  if (voice) speech.say(`${title}. ${body}`, priority);
}

/** Lưu file: điện thoại mở bảng chia sẻ, web tải về. */
export async function saveFile(name: string, blob: Blob): Promise<void> {
  if (isNative) {
    const text = !blob.type.startsWith('video');
    const f = await Filesystem.writeFile({ path: name, directory: Directory.Cache, data: text ? await blob.text() : await blobToBase64(blob), ...(text ? { encoding: Encoding.UTF8 } : {}) });
    await Share.share({ title: name, files: [f.uri] });
    return;
  }
  const host = (window as any).claude;
  if (host?.use) {
    const d = await host.use('downloads');
    if (d) { await d.save({ filename: name, data: blob }); return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
/** Trả về false nếu máy không có bảng chia sẻ (khi đó giao diện chép link). */
export async function shareLink(title: string, url: string): Promise<boolean> {
  try {
    if (isNative) { await Share.share({ title, url }); return true; }
    if (navigator.share) { await navigator.share({ title, url }); return true; }
  } catch (e: any) { if (/abort|cancel/i.test(e?.name + e?.message)) return true; }
  return false;
}
export async function copy(text: string): Promise<boolean> { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } }

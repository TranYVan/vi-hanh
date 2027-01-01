import * as ml from 'maplibre-gl';
import { BufferTarget, CanvasSource, Mp4OutputFormat, Output, WebMOutputFormat, canEncodeVideo } from 'mediabunny';
import type { Pack } from './pack';
import type { LngLat, Place, Track } from './types';
import { along, bbox, bearing, dist, fmtKm, measure } from './geo';
import { buildStyle } from '../map/style';
import type { BaseMap } from './store';

export interface RecapOpts { title: string; from: number; to: number; tracks: Track[]; places: Place[]; shape: 'tall' | 'wide'; base: BaseMap; pack: Pack | null; seconds: number; fps?: number }
export interface Stats { km: number; days: number; trips: number; places: number; hours: number; high: number | null; longest: Track | null }

const day = (t: number) => new Date(t).toLocaleDateString('vi-VN');
export function stats(tracks: Track[], places: Place[]): Stats {
  const days = new Set<string>(); let high: number | null = null, ms = 0;
  for (const t of tracks) for (let i = 0; i < t.pts.length; i++) {
    const p = t.pts[i];
    days.add(day(p[2]));
    if (p[3] != null && (high == null || p[3] > high)) high = p[3];
    // chỉ tính lúc đang chạy, bỏ quãng nghỉ trên 5 phút
    if (i && !t.breaks?.includes(i)) { const d = p[2] - t.pts[i - 1][2]; if (d < 300000) ms += d; }
  }
  return { km: tracks.reduce((s, t) => s + t.km, 0), days: days.size, trips: tracks.length, places: places.length, hours: ms / 36e5, high, longest: tracks.reduce<Track | null>((a, t) => !a || t.km > a.km ? t : a, null) };
}
export const inRange = (tracks: Track[], places: Place[], from: number, to: number) => ({
  tracks: tracks.filter(t => t.start <= to && t.end >= from).sort((a, b) => a.start - b.start),
  places: places.filter(p => p.status === 'been' && (p.visitedAt ?? p.createdAt) >= from && (p.visitedAt ?? p.createdAt) <= to),
});

const ease = (t: number) => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const FONT = '"Be Vietnam Pro", system-ui, sans-serif';

export async function renderRecap(o: RecapOpts, progress: (p: number, frame: HTMLCanvasElement) => void, signal: AbortSignal): Promise<{ blob: Blob; ext: string }> {
  if (typeof VideoEncoder === 'undefined') throw new Error('Trình duyệt này chưa hỗ trợ xuất video. Hãy dùng Chrome, Edge, hoặc Safari 16.4 trở lên.');
  const [W, H] = o.shape === 'tall' ? [720, 1280] : [1280, 720], fps = o.fps ?? 30;
  const soft = (k: number) => 1 - (1 - k) ** (30 / fps); // làm mượt như nhau ở mọi tốc độ khung hình
  const mp4 = await canEncodeVideo('avc', { width: W, height: H, bitrate: 6e6 });
  if (!mp4 && !(await canEncodeVideo('vp9', { width: W, height: H, bitrate: 5e6 }))) throw new Error('Máy này không có bộ mã hoá video phù hợp.');

  const holder = document.createElement('div');
  holder.style.cssText = `position:fixed;left:-9999px;top:0;width:${W / 2}px;height:${H / 2}px`;
  document.body.append(holder);
  const all = o.tracks.flatMap(t => t.pts), ab = bbox(all);
  const pad = o.shape === 'tall' ? { top: 80, bottom: 205, left: 40, right: 40 } : { top: 70, bottom: 90, left: 60, right: 60 };
  const map = new ml.Map({
    container: holder, style: await buildStyle(o.base, o.pack), interactive: false, attributionControl: false, pixelRatio: 2, fadeDuration: 0, maxPitch: 60,
    bounds: [[ab[0], ab[1]], [ab[2], ab[3]]], fitBoundsOptions: { padding: pad }, canvasContextAttributes: { preserveDrawingBuffer: true, antialias: true },
  });
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const g = out.getContext('2d')!;
  const output = new Output({ format: mp4 ? new Mp4OutputFormat({ fastStart: 'in-memory' }) : new WebMOutputFormat(), target: new BufferTarget() });
  const source = new CanvasSource(out, { codec: mp4 ? 'avc' : 'vp9', bitrate: 6e6 });
  output.addVideoTrack(source, { frameRate: fps });

  try {
    await Promise.all([new Promise<void>((ok, no) => { map.once('load', () => ok()); setTimeout(() => no(new Error('Bản đồ tải quá lâu, hãy thử lại khi mạng tốt hơn.')), 45000); }), document.fonts.load(`800 40px ${FONT}`), document.fonts.load(`500 20px ${FONT}`)]);
    for (const l of ['x-radar', 'x-radar-l']) map.setLayoutProperty(l, 'visibility', 'none');
    if (map.getSource('dem')) map.setTerrain({ source: 'dem', exaggeration: 1.5 });
    await output.start();

    const photos = new Map<string, ImageBitmap>();
    for (const p of o.places) if (p.photos[0]) try { photos.set(p.id, await createImageBitmap(p.photos[0])); } catch { /* ảnh hỏng */ }
    const S = stats(o.tracks, o.places);
    const runs = o.tracks.map(t => {
      const m = measure(t.pts, t.breaks), total = m[m.length - 1];
      // địa điểm đã ghé hiện lên khi xe chạy ngang qua
      const near = o.places.map(p => { let b = Infinity, at = 0; t.pts.forEach((q, i) => { const d = dist(q, [p.lng, p.lat]); if (d < b) { b = d; at = m[i]; } }); return { p, at, d: b }; }).filter(x => x.d < 1500).sort((a, b) => a.at - b.at);
      return { t, m, total, near };
    });
    const intro = 2.4, outro = 4, body = Math.max(o.tracks.length * 4, o.seconds - intro - outro);
    // chặng ngắn vẫn có đủ thời lượng để kịp nhìn
    const w = runs.map(r => Math.sqrt(r.total)), sw = w.reduce((a, b) => a + b, 0) || 1;
    const segs = runs.map((r, i) => ({ ...r, dur: Math.max(3.5, body * w[i] / sw) }));
    const over = map.cameraForBounds([[ab[0], ab[1]], [ab[2], ab[3]]], { padding: pad })!;
    const oc = ml.LngLat.convert(over.center as any), oz = over.zoom!;
    const totalF = Math.round((intro + outro + segs.reduce((s, x) => s + x.dur, 0)) * fps);
    let f = 0, km0 = 0;

    const draw = (c: ArrayLike<any>[], upTo: LngLat | null, color: string, width: number, breaks: number[] = []) => {
      const b = map.getBounds(), ex = (b.getEast() - b.getWest()) * 0.35, ey = (b.getNorth() - b.getSouth()) * 0.35;
      const ok = (p: ArrayLike<any>) => p[0] > b.getWest() - ex && p[0] < b.getEast() + ex && p[1] > b.getSouth() - ey && p[1] < b.getNorth() + ey;
      const path = new Path2D(); let pen = false, lx = -99, ly = -99;
      const step = Math.max(1, Math.floor(c.length / 1500));
      const to = (p: ArrayLike<any>, last = false) => {
        if (!ok(p)) { pen = false; return; }
        const q = map.project([p[0], p[1]]), x = q.x * 2, y = q.y * 2;
        if (pen && !last && Math.hypot(x - lx, y - ly) < 2) return;
        if (pen) path.lineTo(x, y); else path.moveTo(x, y); pen = true; lx = x; ly = y;
      };
      for (let i = 0; i < c.length; i += step) { if (breaks.some(b => b > i - step && b <= i)) pen = false; to(c[i]); }
      if (upTo) to(upTo, true); else if (c.length) to(c[c.length - 1], true);
      g.lineCap = g.lineJoin = 'round';
      g.lineWidth = width + 6; g.strokeStyle = '#ffffff'; g.stroke(path);
      g.lineWidth = width; g.strokeStyle = color; g.stroke(path);
    };
    const text = (s: string, x: number, y: number, size: number, weight = 700, color = '#fff', align: CanvasTextAlign = 'left', max = W - 72) => {
      g.textAlign = align; g.fillStyle = color;
      do { g.font = `${weight} ${size}px ${FONT}`; } while (g.measureText(s).width > max && --size > 14);
      g.fillText(s, x, y);
    };
    /** Cột cây số: nét nhận diện của app. */
    const milestone = (x: number, y: number, w: number, h: number, top: string, big: string, small: string) => {
      const r = w / 2.2;
      g.save(); g.shadowColor = '#0006'; g.shadowBlur = 18; g.shadowOffsetY = 5;
      g.beginPath(); g.roundRect(x, y, w, h, [r, r, 6, 6]); g.fillStyle = '#fff'; g.fill(); g.restore();
      g.save(); g.beginPath(); g.roundRect(x, y, w, h, [r, r, 6, 6]); g.clip(); g.fillStyle = '#d7263d'; g.fillRect(x, y, w, h * 0.4); g.restore();
      text(top, x + w / 2, y + h * 0.3, h * 0.15, 700, '#fff', 'center', w * 0.8);
      text(big, x + w / 2, y + h * 0.7, h * 0.27, 800, '#22262a', 'center', w * 0.88);
      text(small, x + w / 2, y + h * 0.9, h * 0.13, 600, '#22262a', 'center', w * 0.88);
    };
    const frame = async (cam: ml.JumpToOptions, paint: () => void) => {
      if (signal.aborted) throw new DOMException('Đã dừng', 'AbortError');
      map.jumpTo(cam); map.redraw();
      if (!map.areTilesLoaded()) await new Promise<void>(ok => { const t = setTimeout(ok, f < 5 ? 8000 : 1500); map.once('idle', () => { clearTimeout(t); ok(); }); map.triggerRepaint(); });
      map.redraw();
      g.drawImage(map.getCanvas(), 0, 0, W, H);
      const s = g.createLinearGradient(0, 0, 0, H);
      s.addColorStop(0, '#0009'); s.addColorStop(0.2, '#0000'); s.addColorStop(0.72, '#0000'); s.addColorStop(1, '#000a');
      g.fillStyle = s; g.fillRect(0, 0, W, H);
      paint();
      text(o.pack ? '© OpenStreetMap, Overture Maps, Copernicus, Mapzen' : o.base === 'sat' ? '© OpenStreetMap, OpenFreeMap, Esri, Maxar, Mapzen' : '© OpenStreetMap, OpenFreeMap, OpenMapTiles, Mapzen', W - 16, H - 12, 13, 500, '#ffffffc0', 'right');
      await source.add(f / fps, 1 / fps);
      if (f % 3 === 0) progress(f / totalF, out);
      f++;
    };

    for (let i = 0, n = Math.round(intro * fps); i < n; i++) {
      const k = i / n, a = ease(k * 3) * (1 - ease((k - 0.85) / 0.15));
      await frame({ center: oc, zoom: oz - 0.15 + 0.15 * k, pitch: 20 * ease(k), bearing: 0 }, () => {
        g.globalAlpha = a; g.fillStyle = '#d7263d'; g.fillRect(0, H * 0.36, W, H * 0.2);
        text(o.title, W / 2, H * 0.455, 58, 800, '#fff', 'center');
        text(`${day(o.from)} – ${day(o.to)}`, W / 2, H * 0.455 + 50, 28, 600, '#fff', 'center'); g.globalAlpha = 1;
      });
    }
    let pose = { center: [oc.lng, oc.lat] as LngLat, zoom: oz, pitch: 20, bearing: 0 };
    for (let r = 0; r < segs.length; r++) {
      const { t, m, total, near, dur } = segs[r], n = Math.round(dur * fps), pts = t.pts as unknown as ArrayLike<any>[];
      const b = bbox(t.pts), cam = map.cameraForBounds([[b[0], b[1]], [b[2], b[3]]], { padding: pad })!;
      const z = Math.min(13.5, Math.max(cam.zoom! + 1.3, 6)), start = { ...pose };
      const win = Math.max(total * 0.12, 800);
      let c = along(pts as any, m, win / 2).p, br = 0;
      for (let i = 0; i < n; i++) {
        const u = i / n, at = total * ease((u - 0.12) / 0.8), here = along(pts as any, m, at);
        const goal = along(pts as any, m, Math.min(total, at + win * 0.25)).p, ahead = along(pts as any, m, Math.min(total, at + win)).p, back = along(pts as any, m, Math.max(0, at - win * 0.3)).p;
        c = [mix(c[0], goal[0], soft(0.08)), mix(c[1], goal[1], soft(0.08))];
        const want = dist(back, ahead) > 50 ? bearing(back, ahead) : br;
        // xoay chậm để đường đèo ngoằn ngoèo không làm chóng mặt
        br += (((want - br + 540) % 360) - 180) * soft(0.012);
        const k = ease(u / 0.12);
        pose = { center: [mix(start.center[0], c[0], k), mix(start.center[1], c[1], k)], zoom: mix(start.zoom, z, k), pitch: mix(start.pitch, 52, k), bearing: start.bearing + (((br - start.bearing + 540) % 360) - 180) * k };
        await frame(pose, () => {
          for (let q = 0; q < r; q++) draw(segs[q].t.pts as any, null, '#8e2a38', 5, segs[q].t.breaks);
          draw(pts.slice === undefined ? pts : (pts as any).slice(0, here.i + 1), here.p, '#d7263d', 8, t.breaks);
          const q = map.project(here.p);
          g.beginPath(); g.arc(q.x * 2, q.y * 2, 15, 0, 7); g.fillStyle = '#f7c62f'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#22262a'; g.stroke();
          const alt = t.pts[here.i][3];
          text(t.name, 36, 72, 38, 800);
          text(new Date(t.pts[here.i][2]).toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric' }) + (alt != null ? ` · cao ${Math.round(alt).toLocaleString('vi-VN')} m` : ''), 36, 110, 24, 500);
          milestone(36, H - 210, 140, 172, 'ĐÃ ĐI', String(Math.round(km0 + at / 1000)), 'km');
          const show = near.filter(x => at >= x.at && at < x.at + total * 0.14).pop();
          if (show) {
            const a = ease((at - show.at) / (total * 0.015)), img = photos.get(show.p.id), x = 200, w = W - x - 36;
            g.globalAlpha = a;
            if (img) {
              const s = Math.min(w, 380), y = H - 60 - 34 - s * 0.75 - 40;
              g.fillStyle = '#fff'; g.fillRect(x - 8, y - 8, s + 16, s * 0.75 + 16);
              const sc = Math.max(s / img.width, (s * 0.75) / img.height), sw = s / sc, sh = (s * 0.75) / sc;
              g.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, s, s * 0.75);
            }
            text(show.p.name, x, H - 84, 32, 800, '#fff', 'left', w);
            text(show.p.rating ? '★'.repeat(show.p.rating) : show.p.note.slice(0, 60), x, H - 48, 24, 600, '#f7c62f', 'left', w);
            g.globalAlpha = 1;
          }
        });
      }
      km0 += t.km;
    }
    const s0 = { ...pose };
    for (let i = 0, n = Math.round(outro * fps); i < n; i++) {
      const k = ease(i / n / 0.35), a = ease((i / n - 0.3) / 0.15);
      await frame({ center: [mix(s0.center[0], oc.lng, k), mix(s0.center[1], oc.lat, k)], zoom: mix(s0.zoom, oz, k), pitch: mix(s0.pitch, 0, k), bearing: (((s0.bearing + 540) % 360) - 180) * (1 - k) }, () => {
        for (const x of segs) draw(x.t.pts as any, null, '#d7263d', 6, x.t.breaks);
        if (a <= 0) return;
        g.globalAlpha = a;
        const bh = o.shape === 'tall' ? 330 : 210, y = H - bh - 46;
        text(o.title, W / 2, 84, 46, 800, '#fff', 'center');
        g.fillStyle = '#22262af0'; g.fillRect(0, y, W, bh);
        const cells: [string, string][] = [[fmtKm(S.km), 'quãng đường'], [String(S.days), 'ngày trên đường'], [String(S.trips), 'hành trình'], [String(S.places), 'điểm đã ghé'], ...(S.high != null ? [[`${Math.round(S.high).toLocaleString('vi-VN')} m`, 'điểm cao nhất']] : []), [`${Math.round(S.hours)} giờ`, 'cầm lái']] as [string, string][];
        const cols = o.shape === 'tall' ? 2 : cells.length, rh = o.shape === 'tall' ? 104 : 200;
        cells.forEach(([v, l], j) => { const x = (W / cols) * (j % cols + 0.5), yy = y + Math.floor(j / cols) * rh + (o.shape === 'tall' ? 56 : 104); text(v, x, yy, o.shape === 'tall' ? 42 : 38, 800, '#f7c62f', 'center', W / cols - 20); text(l, x, yy + 32, 21, 500, '#fff', 'center', W / cols - 16); });
        g.globalAlpha = 1;
      });
    }
    progress(1, out);
    await output.finalize();
    return { blob: new Blob([(output.target as BufferTarget).buffer!], { type: mp4 ? 'video/mp4' : 'video/webm' }), ext: mp4 ? 'mp4' : 'webm' };
  } catch (e) { await output.cancel().catch(() => {}); throw e; }
  finally { map.remove(); holder.remove(); }
}

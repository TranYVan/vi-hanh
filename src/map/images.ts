import type { Map } from 'maplibre-gl';
import { CATS, type Cat } from '../lib/types';
import { CAT_PATH } from '../ui/icons';

/** Vẽ ký hiệu khi bản đồ cần: "cat-food" (đặc = đã ghé), "want-food" (viền = dự định), "x-arrow". */
export function provideImages(map: Map) {
  map.on('styleimagemissing', ({ id }: { id: string }) => {
    if (map.hasImage(id)) return;
    const r = 2, m = id.match(/^(cat|want)-(\w+)$/);
    if (!m && id !== 'x-arrow') return;
    const n = 30 * r, c = document.createElement('canvas'), g = c.getContext('2d')!;
    c.width = c.height = n; g.scale(r, r);
    if (m) {
      const { color } = CATS[m[2] as Cat], been = m[1] === 'cat';
      g.beginPath(); g.arc(15, 15, 13, 0, 7); g.fillStyle = been ? color : '#fff'; g.fill();
      g.lineWidth = 2.4; g.strokeStyle = been ? '#fff' : color; g.stroke();
      g.translate(6.6, 6.6); g.scale(0.7, 0.7); g.lineWidth = 2.3; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = been ? '#fff' : color;
      g.stroke(new Path2D(CAT_PATH[m[2] as Cat]));
    } else {
      g.beginPath(); g.moveTo(15, 3); g.lineTo(24, 25); g.lineTo(15, 20); g.lineTo(6, 25); g.closePath();
      g.fillStyle = '#1c5fa8'; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.lineJoin = 'round'; g.stroke(); g.fill();
    }
    map.addImage(id, g.getImageData(0, 0, n, n), { pixelRatio: r });
  });
}

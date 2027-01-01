import { addProtocol } from 'maplibre-gl';

/** Ô bản đồ ngoại tuyến gom trong một file JSON: { "z-x-y": base64 }. Ảnh vệ tinh chỉ tải khi được chọn. */
const files: Record<string, Promise<Record<string, string>>> = {};
export function registerPack(base: string) {
  addProtocol('pack', async req => {
    const [, set, id] = req.url.match(/^pack:\/\/(\w+)\/(.+)$/)!;
    files[set] ??= fetch(`${base}${set}.json`).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
    const s = (await files[set])[id];
    if (!s) throw new Error('Ngoài vùng dữ liệu');
    return { data: Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer };
  });
}

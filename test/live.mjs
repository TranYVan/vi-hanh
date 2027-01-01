// Bản đầy đủ với máy chủ ngoài được giả lập: kiểm tra đúng địa chỉ, đúng tham số và cách app xử lý khi mất mạng.
import { launch, serve, check } from './browser.mjs';
const { url, close } = await serve('dist-single');
const b = await launch();
const go = async down => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, geolocation: { latitude: 22.8264, longitude: 104.9836 }, permissions: ['geolocation'] }), p = await c.newPage(), seen = {}, errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https:/, r => {
    const u = new URL(r.request().url()); seen[u.host] = (seen[u.host] ?? 0) + 1;
    const j = o => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (down) return r.abort();
    if (u.host === 'tiles.openfreemap.org') return j({ version: 8, sources: {}, layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#ddeedd' } }] });
    if (u.host === 'photon.komoot.io') return j({ features: [{ properties: { osm_type: 'N', osm_id: 1, name: 'Đồng Văn', osm_key: 'place', osm_value: 'town', state: 'Hà Giang' }, geometry: { coordinates: [105.3627, 23.2783] } }] });
    if (u.host === 'overpass-api.de') { const q = decodeURIComponent(r.request().postData()); return j({ elements: /around/.test(q) ? [{ type: 'node', id: 5, lat: 22.8264, lon: 104.987, tags: { amenity: 'cafe', name: 'Cafe Võng Dốc Tình', opening_hours: '7-22' } }] : [{ type: 'way', tags: { highway: 'trunk', maxspeed: '40', name: 'QL4C' }, geometry: [{ lat: 22.8264, lon: 104.97 }, { lat: 22.8264, lon: 104.99 }] }] }); }
    if (u.host === 'valhalla1.openstreetmap.de') { const q = JSON.parse(u.searchParams.get('json')); seen.costing = q.costing; return j({ trip: { legs: [{ shape: '_izlhA~rlgdF_{geC~ywl@_kwzCn`{nI' }], summary: { length: 146, time: 14400 } } }); }
    return r.abort();
  });
  await p.goto(url); await p.waitForSelector('nav'); await p.waitForTimeout(800);
  await p.getByLabel('Ghi hành trình').click();
  for (let i = 0; i < 5; i++) { await c.setGeolocation({ latitude: 22.8264, longitude: 104.9836 + i * 0.0003 }); await p.waitForTimeout(350); }
  const hud = (await p.locator('.hud').innerText()).replace(/\n+/g, ' | '), notes = await p.locator('.notice').allInnerTexts();
  await p.getByRole('button', { name: 'Kết thúc' }).click();
  await p.locator('nav button', { hasText: 'Chuyến đi' }).click(); await p.getByRole('button', { name: 'Lập chuyến' }).click();
  await p.fill('#q', '22.8264, 104.9836'); await p.waitForSelector('.hits button'); await p.locator('.hits button').first().click();
  await p.fill('#q', down ? '23.2783, 105.3627' : 'dong van'); await p.waitForTimeout(900); await p.locator('.hits button').first().click(); await p.waitForTimeout(1200);
  const legs = (await p.locator('.leg').allInnerTexts()).join(), alerts = notes.join('\n');
  console.log(down ? 'Mất mạng' : 'Có mạng');
  check('không có lỗi trong trang', !errs.length, errs);
  if (down) {
    check('báo chưa tải được bản đồ nền', /Chưa tải được bản đồ nền/.test(alerts), alerts);
    check('nối thẳng khi không tìm được đường', /đang nối thẳng/.test(legs), legs);
    check('thử máy chủ dự phòng', seen['overpass.private.coffee'] > 0 && seen['router.project-osrm.org'] > 0, seen);
  } else {
    check('đọc được biển 40 trên QL4C', /40/.test(hud) && /QL4C/.test(hud), hud);
    check('radar báo cafe võng', /Cafe Võng Dốc Tình/.test(alerts), alerts);
    check('tìm đường cho xe máy', /146 km/.test(legs) && seen.costing === 'motorcycle', legs);
  }
  await c.close();
};
await Promise.all([go(false), go(true)]); await b.close(); close();

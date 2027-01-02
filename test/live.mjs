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
/** Dán link Google Maps vào ô tìm kiếm: lưu đúng vị trí của quán, không gửi link cho máy chủ tìm kiếm. */
const pasteGoogleLink = async () => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(), searches = [], errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https:/, r => { if (new URL(r.request().url()).host === 'photon.komoot.io') searches.push(r.request().url()); return r.abort(); });
  await p.goto(url); await p.waitForSelector('nav');
  const link = 'https://www.google.com/maps/place/Ti%E1%BB%87m+L%E1%BA%A9u+H%E1%BA%BBm/@11.7260,109.1900,17z/data=!3m1!4b1!4m6!3m5!1s0x3170bfbfb1f3e279:0xe2bc89757b2cce9d!8m2!3d11.7246121!4d109.1938592!16s%2Fg%2F11v5xzxf5p';
  const results = p.locator('.hits button'), panel = p.getByLabel('Chi tiết địa điểm');
  console.log('Dán link Google Maps');
  await p.fill('#q', link); await results.first().waitFor();
  check('link đầy đủ cho đúng một kết quả', await results.count() === 1 && /Tiệm Lẩu Hẻm/.test(await results.innerText()), await results.allInnerTexts());
  await results.click(); await p.getByRole('button', { name: 'Lưu địa điểm' }).click();
  check('form lưu điền sẵn tên quán', await p.inputValue('#pl-name') === 'Tiệm Lẩu Hẻm', await p.inputValue('#pl-name'));
  await p.getByRole('button', { name: 'Lưu', exact: true }).click(); await p.getByLabel('Đóng', { exact: true }).click();
  await p.locator('nav button', { hasText: 'Địa điểm' }).click(); await p.locator('.list button', { hasText: 'Tiệm Lẩu Hẻm' }).click();
  const saved = await panel.innerText();
  check('địa điểm đã lưu nằm đúng vị trí của quán', /Tiệm Lẩu Hẻm/.test(saved) && /11\.72461, 109\.19386/.test(saved), saved);
  await p.getByLabel('Đóng', { exact: true }).click(); await p.locator('nav button', { hasText: 'Bản đồ' }).click();
  await p.fill('#q', link); await results.click(); await panel.waitFor();
  check('dán lại link của quán đã lưu thì mở quán đó, không mời lưu lần nữa', await panel.getByRole('button', { name: 'Sửa' }).count() === 1 && !await panel.getByRole('button', { name: 'Lưu địa điểm' }).count(), await panel.innerText());
  await p.fill('#q', 'https://maps.app.goo.gl/f5dbj7jQFzuRCsVY6'); await p.locator('.hits .msg').waitFor(); await p.waitForTimeout(900);
  const message = await p.locator('.hits').innerText();
  check('link rút gọn được hướng dẫn cách làm khác', /Link rút gọn/.test(message) && /thanh địa chỉ/.test(message) && /toạ độ/.test(message) && !await results.count(), message);
  check('không gửi link cho máy chủ tìm kiếm', !searches.length, searches);
  await p.fill('#q', 'https://www.google.com/maps?q=10.91,107.98'); await results.first().waitFor();
  check('link không có tên vẫn có chữ trong kết quả', /Điểm chưa có tên/.test(await results.innerText()), await results.innerText());
  await p.keyboard.press('Enter'); await panel.getByText('10.91000, 107.98000').waitFor();
  await p.getByRole('button', { name: 'Lưu địa điểm' }).click(); check('link không có tên thì để trống tên cho người dùng đặt', await p.inputValue('#pl-name') === '');
  await p.keyboard.press('Escape');
  await p.locator('nav button', { hasText: 'Chuyến đi' }).click(); await p.getByRole('button', { name: 'Lập chuyến' }).click();
  await p.fill('#q', link); await results.first().waitFor(); await p.keyboard.press('Enter'); await p.locator('.stop').waitFor();
  check('đang chấm điểm thì link thành điểm của chuyến', await p.getByLabel('Tên điểm 1').inputValue() === 'Tiệm Lẩu Hẻm');
  check('không có lỗi trong trang', !errs.length, errs);
  await c.close();
};
/** Nút Chia sẻ của Google Maps trên Android. Phần native được giả lập: `__share` gửi chữ vào app, `__http` trả lời thay Google. */
const shareFromGoogleMaps = async () => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https:/, r => r.abort());
  await p.addInitScript(() => {
    window.androidBridge = { postMessage() {} };
    window.Capacitor = {
      PluginHeaders: [{ name: 'SharedText', methods: [{ name: 'addListener', rtype: 'callback' }] }, { name: 'CapacitorHttp', methods: [{ name: 'get', rtype: 'promise' }] }],
      nativeCallback: (plugin, method, options, callback) => { window.__share = text => callback({ text }); return 'listener'; },
      nativePromise: async (plugin, method, { url }) => window.__http(url),
    };
    const id = '16338084685864029853';
    window.__online = url => url.includes('output=embed')
      ? { status: 200, headers: {}, data: `[["1","${id}"],"/g/x",null,[1,2],null,"gcid:bistro"],[["0x1:0x2","Tiệm Lẩu Hẻm",[11.7246121,109.1938592],"${id}"]]` }
      : { status: 302, headers: { Location: 'https://www.google.com/maps/place/Ti%E1%BB%87m+L%E1%BA%A9u+H%E1%BA%BBm,+V%C4%A9nh+Hy/data=!4m2!3m1!1s0x3170bfbfb1f3e279:0xe2bc89757b2cce9d' } };
    window.__http = () => { throw new Error('offline'); };
  });
  await p.goto(url); await p.waitForSelector('nav'); await p.waitForFunction(() => window.__share);
  const share = () => p.evaluate(() => window.__share('Tiệm Lẩu Hẻm\nhttps://maps.app.goo.gl/f5dbj7jQFzuRCsVY6'));
  const panel = p.getByLabel('Chi tiết địa điểm'), message = p.locator('.hits .msg');
  console.log('Chia sẻ từ Google Maps');
  await share(); await message.filter({ hasText: 'Kiểm tra mạng' }).waitFor(); check('mất mạng thì báo, không mở địa điểm', !await panel.count());
  await p.evaluate(() => { window.__http = window.__online; });
  await p.locator('nav button', { hasText: 'Địa điểm' }).click(); await share(); await panel.waitFor();
  check('chia sẻ lại cùng link thì mở đúng quán', /Tiệm Lẩu Hẻm/.test(await panel.innerText()) && /11\.72461, 109\.19386/.test(await panel.innerText()), await panel.innerText());
  await p.getByRole('button', { name: 'Lưu địa điểm' }).click();
  check('form lưu chọn sẵn loại quán ăn', await p.locator('dialog .chips [aria-pressed=true]').innerText() === 'Quán ăn');
  await p.keyboard.press('Escape');
  await p.locator('nav button', { hasText: 'Chuyến đi' }).click(); await p.getByRole('button', { name: 'Lập chuyến' }).click();
  await share(); await p.locator('.stop').waitFor();
  check('đang chấm điểm thì quán được chia sẻ thành điểm của chuyến', await p.getByLabel('Tên điểm 1').inputValue() === 'Tiệm Lẩu Hẻm');
  check('không có lỗi trong trang', !errs.length, errs);
  await c.close();
};
await Promise.all([go(false), go(true)]); await pasteGoogleLink(); await shareFromGoogleMaps(); await b.close(); close();

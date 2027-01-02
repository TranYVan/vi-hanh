import { launch, serve, check } from './browser.mjs';
const [,, dir = 'dist-demo', out = 'test-results', only = ''] = process.argv;
const { url, close } = await serve(dir);
const b = await launch();
const errs = [];
async function page(w, h) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, locale: 'vi-VN', acceptDownloads: true }); const p = await c.newPage();
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto(url); await p.waitForSelector('nav'); await idle(p); return p;
}
const idle = p => p.evaluate(() => new Promise(ok => { const m = window.__map; const t = setTimeout(ok, 12000); const f = () => m.isStyleLoaded() && m.areTilesLoaded() && !m.isMoving() ? (clearTimeout(t), ok()) : setTimeout(f, 200); setTimeout(f, 900); }));
const shot = (p, n) => p.screenshot({ path: `${out}/${n}.png` });
import { mkdirSync } from 'node:fs'; mkdirSync(out, { recursive: true });
/** Xuất bản sao lưu, mở app trong trình duyệt trống rồi nhập lại. */
async function backup(p) {
  const settings = q => q.getByLabel('Cài đặt', { exact: true }).click();
  await settings(p); const [file] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Xuất bản sao lưu' }).click()]);
  await file.saveAs(out + '/backup.json'); await shot(p, '12-settings'); await p.keyboard.press('Escape');
  const other = await page(390, 844); await settings(other);
  await other.setInputFiles('#backup-file', out + '/backup.json'); const status = other.getByRole('status'); await status.waitFor();
  check('nhập bản sao lưu vào máy khác', /^Đã thêm \d+ mục/.test(await status.innerText()), await status.innerText());
  await other.reload(); await other.waitForSelector('nav'); await tab(other, 'Địa điểm'); check('dữ liệu nhập vào được lưu lại', /Đi sớm/.test(await other.locator('.list').innerText()));
  await settings(other); await other.setInputFiles('#backup-file', out + '/backup.json'); await status.waitFor(); check('nhập lần hai không tạo bản trùng', /đã có sẵn/.test(await status.innerText()), await status.innerText());
  await other.close();
}
/** Di chuyển bản đồ khi bảng đang mở, rồi kiểm tra link mở đúng chỗ mới. Google được thay bằng trang trống. */
async function foodSearch(p) {
  await p.context().route('https://www.google.com/**', route => route.fulfill({ contentType: 'text/html', body: '' }));
  const button = p.getByLabel('Quán ngon quanh đây'); await button.click();
  await p.evaluate(() => window.__map.jumpTo({ center: [105.3, 23.1], zoom: 12 })); await idle(p); await shot(p, '3b-food-pop');
  const center = await p.evaluate(() => window.__map.getCenter().toArray());
  const [opened] = await Promise.all([p.waitForEvent('popup'), p.getByRole('link', { name: 'Cafe' }).click()]);
  await opened.waitForURL('https://www.google.com/**'); const openedUrl = decodeURIComponent(opened.url()), [, lat, lng, zoom] = openedUrl.match(/@([\d.-]+),([\d.-]+),([\d.]+)z/) ?? [];
  check('tìm quán ngon mở Google Maps đúng vùng đang xem', openedUrl.includes('/quán cafe ngon/') && Math.abs(lng - center[0]) < 1e-5 && Math.abs(lat - center[1]) < 1e-5 && +zoom === 13, openedUrl);
  await opened.close(); await button.click();
}
const tab = (p, n) => p.locator('nav button', { hasText: n }).click();
try {
  const p = await page(390, 844);
  if (!only || only === 'ui') {
    await shot(p, '1-map');
    await p.getByLabel('Radar quanh đây').click(); await shot(p, '2-radar-pop');
    await p.getByRole('button', { name: /Quét/ }).click(); await idle(p); await shot(p, '3-radar');
    check('radar tìm thấy điểm', /^[1-9]\d* điểm/.test(await p.locator('.panel h2').textContent()));
    await p.getByLabel('Đóng radar').click();
    await foodSearch(p);
    await p.fill('#q', 'ma pi leng'); await p.waitForSelector('.hits li button'); await shot(p, '4-search');
    check('tìm không dấu ra Mã Pì Lèng', /Mã Pì Lèng/i.test(await p.locator('.hits').innerText())); await p.locator('.hits button').first().click(); await idle(p);
    await p.getByLabel('Kiểu bản đồ').click(); await p.getByRole('button', { name: 'Vệ tinh' }).click(); await p.getByText('Xem 3D').click(); await p.getByLabel('Kiểu bản đồ').click(); await idle(p); await shot(p, '5-sat3d');
    await p.getByRole('button', { name: 'Lưu địa điểm' }).click(); await p.getByRole('button', { name: 'Đã trải nghiệm' }).click(); await p.getByLabel('4 sao').click(); await p.fill('#pl-note', 'Đi sớm'); await shot(p, '6-form'); await p.getByRole('button', { name: 'Lưu', exact: true }).click();
    await tab(p, 'Địa điểm'); await shot(p, '7-places'); check('địa điểm vừa lưu có trong danh sách', await p.locator('.list li').count() === 5);
    await p.getByLabel('Kiểu bản đồ').click(); await p.getByRole('button', { name: 'Địa hình' }).click(); await p.getByText('Xem 3D').click(); await p.getByLabel('Kiểu bản đồ').click();
    await tab(p, 'Chuyến đi'); await p.locator('.list button').first().click(); await idle(p); await shot(p, '8-trip');
    check('chuyến mẫu dài 354 km', /354 km/.test(await p.locator('.sum').innerText()));
    await p.getByLabel('Chia sẻ chuyến').click(); await shot(p, '9-share'); const links = await p.locator('dialog .link input').evaluateAll(a => a.map(x => x.value)); check('có link Google Maps và Google Earth', links.length === 2 && links[0].includes('google.com/maps/dir') && links[1].includes('earth.google.com'), links);
    const [d] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Lưu file KML' }).click()]); await d.saveAs(out + '/trip.kml'); await p.keyboard.press('Escape');
    await p.getByLabel('Danh sách chuyến').click(); await p.getByRole('button', { name: 'Lập chuyến' }).click();
    for (const [x, y] of [[120, 250], [260, 200], [200, 300]]) { await p.mouse.click(x, y); await p.waitForTimeout(500); }
    await p.waitForTimeout(500); await shot(p, '10-newtrip'); check('chấm 3 điểm thành 2 chặng', await p.locator('.stop').count() === 3 && await p.locator('.leg').count() === 2);
    await tab(p, 'Recap'); await idle(p); await shot(p, '11-recap'); check('recap cộng đủ 354 km', /354/.test(await p.locator('.mile').innerText()));
    await p.reload(); await p.waitForSelector('nav'); await tab(p, 'Địa điểm'); check('tải lại trang vẫn còn địa điểm', await p.locator('.list li').count() === 5);
    await p.locator('.list button').first().click(); await p.getByRole('button', { name: 'Sửa', exact: true }).click();
    await p.getByRole('button', { name: 'Xoá', exact: true }).click(); await p.getByRole('button', { name: 'Giữ lại' }).click(); await p.getByLabel('Đóng', { exact: true }).last().click(); await p.getByLabel('Đóng', { exact: true }).click();
    check('xoá địa điểm phải hỏi lại', await p.locator('.list li').count() === 5);
    await backup(p);
  }
  if (!only || only === 'ride') {
    await tab(p, 'Recap'); const before = await p.locator('.mile').innerText();
    await tab(p, 'Chuyến đi'); await p.locator('.list button', { hasText: 'Vòng Hà Giang' }).click(); await p.getByRole('button', { name: 'Chạy thử' }).click();
    const seen = new Set(); let n = 0;
    for (let i = 0; i < 60; i++) { await p.waitForTimeout(250); for (const t of await p.locator('.notice').allInnerTexts()) if (!seen.has(t)) { seen.add(t); if (/dân cư|tốc độ/.test(t) && n++ < 2) await shot(p, 'r' + n); } }
    const said = [...seen].join('\n'); check('báo vào khu dân cư', /Vào khu dân cư/.test(said), said); check('báo quá tốc độ', /quá tốc độ/.test(said), said); check('radar chỉ báo quán gần', /Cách \d+ m/.test(said) && !/Cách [\d,]+ km/.test(said), said); await shot(p, 'r-end');
    await p.getByRole('button', { name: 'Kết thúc' }).click(); check('hành trình chạy thử được lưu', /^Chạy thử/.test(await p.locator('.title').inputValue()));
    await p.getByLabel('Về recap').click(); await shot(p, 'r-recap'); check('chạy thử không tính vào recap', await p.locator('.mile').innerText() === before);
  }
  if (!only || only === 'wide') { const q = await page(1280, 800); await shot(q, 'w-map'); await tab(q, 'Chuyến đi'); await q.locator('.list button').first().click(); await idle(q); await shot(q, 'w-trip'); }
  if (only === 'video') {
    await tab(p, 'Recap'); await p.getByRole('button', { name: 'Tạo video recap' }).click(); if (process.argv[5] === 'wide') await p.getByRole('button', { name: /Ngang/ }).click(); await p.getByRole('button', { name: 'Bắt đầu dựng' }).click();
    const t = Date.now(); while (Date.now() - t < 540000 && !(await p.locator('video.vid').count()) && !(await p.locator('.err').count())) { await p.waitForTimeout(3000); }
    const failed = await p.locator('.err').count() > 0; check('xuất được video', !failed, failed && await p.locator('.err').innerText());
    if (failed) await shot(p, 'video-error');
    else { const [d] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: /Tải video/ }).click()]); console.log(d.suggestedFilename(), Math.round((Date.now() - t) / 1000) + 's'); await d.saveAs(out + '/' + d.suggestedFilename()); }
  }
} catch (e) { check('chạy hết kịch bản', false, e.message.slice(0, 600)); }
check('không có lỗi console', !errs.length, [...new Set(errs)].slice(0, 8)); await b.close(); close();

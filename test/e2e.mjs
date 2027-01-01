import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const [,, dir = 'dist-demo', out = '/tmp/shots', only = ''] = process.argv;
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', woff2: 'font/woff2' };
const srv = createServer(async (q, r) => { try { const p = q.url.split('?')[0]; const f = p === '/' ? '/index.html' : p; const b = await readFile(dir + f); r.writeHead(200, { 'content-type': T[f.split('.').pop()] ?? 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
const url = `http://localhost:${srv.address().port}/`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errs = [];
export async function page(w, h) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, locale: 'vi-VN', acceptDownloads: true }); const p = await c.newPage();
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto(url); await p.waitForSelector('nav'); await idle(p); return p;
}
const idle = p => p.evaluate(() => new Promise(ok => { const m = window.__map; const t = setTimeout(ok, 12000); const f = () => m.isStyleLoaded() && m.areTilesLoaded() && !m.isMoving() ? (clearTimeout(t), ok()) : setTimeout(f, 200); setTimeout(f, 900); }));
const shot = (p, n) => p.screenshot({ path: `${out}/${n}.png` });
import { mkdirSync } from 'node:fs'; mkdirSync(out, { recursive: true });
const tab = (p, n) => p.locator('nav button', { hasText: n }).click();
try {
  const p = await page(390, 844);
  if (!only || only === 'ui') {
    await shot(p, '1-map');
    await p.getByLabel('Radar quanh đây').click(); await shot(p, '2-radar-pop');
    await p.getByRole('button', { name: /Quét/ }).click(); await idle(p); await shot(p, '3-radar');
    console.log('radar', await p.locator('.panel h2').textContent());
    await p.getByLabel('Đóng radar').click();
    await p.fill('#q', 'ma pi leng'); await p.waitForSelector('.hits li button'); await shot(p, '4-search');
    await p.locator('.hits button').first().click(); await idle(p);
    await p.getByLabel('Kiểu bản đồ').click(); await p.getByRole('button', { name: 'Vệ tinh' }).click(); await p.getByText('Xem 3D').click(); await p.getByLabel('Kiểu bản đồ').click(); await idle(p); await shot(p, '5-sat3d');
    await p.getByRole('button', { name: 'Lưu địa điểm' }).click(); await p.getByRole('button', { name: 'Đã trải nghiệm' }).click(); await p.getByLabel('4 sao').click(); await p.fill('#pl-note', 'Đi sớm'); await shot(p, '6-form'); await p.getByRole('button', { name: 'Lưu', exact: true }).click();
    await tab(p, 'Địa điểm'); await shot(p, '7-places'); console.log('places', await p.locator('.list li').count());
    await p.getByLabel('Kiểu bản đồ').click(); await p.getByRole('button', { name: 'Địa hình' }).click(); await p.getByText('Xem 3D').click(); await p.getByLabel('Kiểu bản đồ').click();
    await tab(p, 'Chuyến đi'); await p.locator('.list button').first().click(); await idle(p); await shot(p, '8-trip');
    console.log('trip', await p.locator('.sum').innerText());
    await p.getByLabel('Chia sẻ chuyến').click(); await shot(p, '9-share'); console.log(await p.locator('dialog .link input').evaluateAll(a => a.map(x => x.value)));
    const [d] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Lưu file KML' }).click()]); await d.saveAs(out + '/trip.kml'); await p.keyboard.press('Escape');
    await p.getByLabel('Danh sách chuyến').click(); await p.getByRole('button', { name: 'Lập chuyến' }).click();
    for (const [x, y] of [[120, 250], [260, 200], [200, 330]]) { await p.mouse.click(x, y); await p.waitForTimeout(500); }
    await p.waitForTimeout(500); await shot(p, '10-newtrip'); console.log('stops', await p.locator('.stop').count(), await p.locator('.leg').allInnerTexts());
    await tab(p, 'Recap'); await idle(p); await shot(p, '11-recap'); console.log('recap', (await p.locator('.mile').innerText()).replace(/\n/g, ' '));
    await p.reload(); await p.waitForSelector('nav'); await tab(p, 'Địa điểm'); console.log('sau tải lại', await p.locator('.list li').count());
  }
  if (!only || only === 'ride') {
    await tab(p, 'Chuyến đi'); await p.locator('.list button').first().click(); await p.getByRole('button', { name: 'Chạy thử' }).click();
    const seen = new Set(); let n = 0;
    for (let i = 0; i < 60; i++) { await p.waitForTimeout(250); for (const t of await p.locator('.notice').allInnerTexts()) if (!seen.has(t)) { seen.add(t); if (/dân cư|tốc độ/.test(t) && n++ < 2) await shot(p, 'r' + n); } }
    console.log([...seen].map(x => x.replace('\n', ' | '))); await shot(p, 'r-end');
    await p.getByRole('button', { name: 'Kết thúc' }).click(); console.log('track', await p.locator('.title').inputValue(), await p.locator('.sum').innerText());
  }
  if (!only || only === 'wide') { const q = await page(1280, 800); await shot(q, 'w-map'); await tab(q, 'Chuyến đi'); await q.locator('.list button').first().click(); await idle(q); await shot(q, 'w-trip'); }
  if (only === 'video') {
    await tab(p, 'Recap'); await p.getByRole('button', { name: 'Tạo video recap' }).click(); if (process.argv[5] === 'wide') await p.getByRole('button', { name: /Ngang/ }).click(); await p.getByRole('button', { name: 'Bắt đầu dựng' }).click();
    const t = Date.now(); while (Date.now() - t < 540000 && !(await p.locator('video.vid').count()) && !(await p.locator('.err').count())) { await p.waitForTimeout(3000); }
    if (await p.locator('.err').count()) console.log('ERR', await p.locator('.err').innerText());
    else { const [d] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: /Tải video/ }).click()]); console.log(d.suggestedFilename(), Math.round((Date.now() - t) / 1000) + 's'); await d.saveAs(out + '/' + d.suggestedFilename()); }
  }
} catch (e) { console.log('FAIL', e.message.slice(0, 600)); process.exitCode = 1; }
console.log('lỗi console:', [...new Set(errs)].slice(0, 8)); await b.close(); srv.close();

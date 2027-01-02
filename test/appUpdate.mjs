// App điện thoại: sau khi cài bản mới, lần mở đầu tiên phải chạy code mới mà vẫn giữ nền bản đồ đã lưu.
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, serve, check } from './browser.mjs';
const [,, build = 'dist-app'] = process.argv;
const directory = await mkdtemp(join(tmpdir(), 'vi-hanh-')); await cp(build, directory, { recursive: true });
const { url, close } = await serve(directory);
const browser = await launch(), context = await browser.newContext();
const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
await context.route(/^https:/, route => route.request().url() === MAP_STYLE
  ? route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ version: 8, sources: {}, layers: [] }) })
  : route.abort());
const open = async () => { const page = await context.newPage(); await page.goto(url); await page.waitForSelector('nav'); return page; };

const installed = await open();
await installed.evaluate(async () => { await navigator.serviceWorker.ready; });
await installed.close();
// Lần mở đầu, trang tải nền bản đồ trước khi service worker kịp chạy; từ lần hai mới được lưu.
const reopened = await open();
const isMapSaved = await reopened.waitForFunction(async style => !!await (await caches.open('map')).match(style), MAP_STYLE, { timeout: 5000 }).then(() => true, () => false);
check('nền bản đồ được lưu trên máy', isMapSaved);
await reopened.close();

const index = join(directory, 'index.html');
await writeFile(index, (await readFile(index, 'utf8')).replace('</head>', '<meta name="test-build" content="new"></head>'));
const updated = await open();
check('lần mở đầu sau khi cập nhật chạy code mới', await updated.locator('meta[name="test-build"]').count() === 1);

await browser.close(); close(); await rm(directory, { recursive: true });

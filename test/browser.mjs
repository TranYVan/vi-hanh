import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', woff2: 'font/woff2' };

/** Mặc định dùng trình duyệt do playwright-core tải về; đặt CHROME_PATH để dùng Chrome có sẵn. */
export const launch = () => chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
});

export async function serve(directory) {
  const server = createServer(async (request, response) => {
    const path = request.url.split('?')[0], file = path === '/' ? '/index.html' : path;
    try {
      const body = await readFile(directory + file);
      response.writeHead(200, { 'content-type': TYPES[file.split('.').pop()] ?? 'application/octet-stream' }); response.end(body);
    } catch { response.writeHead(404); response.end(); }
  });
  await new Promise(resolve => server.listen(0, resolve));
  return { url: `http://localhost:${server.address().port}/`, close: () => server.close() };
}

/** In từng kết quả và làm lệnh thất bại nếu có kết quả sai. */
export function check(label, passed, detail = '') {
  console.log(passed ? '  đạt ' : '  SAI ', label, passed ? '' : detail);
  if (!passed) process.exitCode = 1;
}

/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { VitePWA } from 'vite-plugin-pwa';

const mapCache = { urlPattern: /^https:\/\/(tiles\.openfreemap\.org|s3\.amazonaws\.com\/elevation-tiles-prod)\//, handler: 'CacheFirst' as const, options: { cacheName: 'map', expiration: { maxEntries: 4000, maxAgeSeconds: 30 * 86400 }, cacheableResponse: { statuses: [200] } } };

const webServiceWorker = () => VitePWA({
  registerType: 'autoUpdate',
  manifest: { name: 'Vi Hành', short_name: 'Vi Hành', description: 'Bản đồ và nhật ký cho phượt thủ', lang: 'vi', theme_color: '#22262a', background_color: '#eef0e4', display: 'standalone', icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }] },
  workbox: { maximumFileSizeToCacheInBytes: 4e6, runtimeCaching: [mapCache] },
});

/** App điện thoại đã có sẵn code trong gói cài. Lưu thêm ở đây thì sau khi cập nhật, lần mở đầu vẫn chạy code cũ. Chỉ lưu nền bản đồ. */
const appServiceWorker = () => VitePWA({
  registerType: 'autoUpdate',
  manifest: false,
  workbox: { globPatterns: [], navigateFallback: null, runtimeCaching: [mapCache] },
});

const OUTPUT_DIRECTORY: Record<string, string> = { demo: 'dist-demo', single: 'dist-single', app: 'dist-app' };

// mode "demo": trang tĩnh kèm dữ liệu Hà Giang; mode "single": một file HTML mở là chạy; mode "app": app điện thoại; mặc định: web
export default defineConfig(({ mode }) => ({
  base: './',
  publicDir: mode === 'demo' ? 'demo-data' : 'public',
  define: mode === 'demo' ? { 'import.meta.env.VITE_PACK': '"1"' } : {},
  plugins: [react(), ...(mode === 'single' ? [viteSingleFile()] : []), ...(mode === 'production' ? [webServiceWorker()] : []), ...(mode === 'app' ? [appServiceWorker()] : [])],
  build: { outDir: OUTPUT_DIRECTORY[mode] ?? 'dist', chunkSizeWarningLimit: 3000 },
  test: { environment: 'node', include: ['test/**/*.test.ts'] },
}));

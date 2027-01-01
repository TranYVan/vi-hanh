import { createRoot } from 'react-dom/client';
import '@fontsource/be-vietnam-pro/vietnamese-500.css';
import '@fontsource/be-vietnam-pro/vietnamese-700.css';
import '@fontsource/be-vietnam-pro/vietnamese-800.css';
import '@fontsource/be-vietnam-pro/latin-500.css';
import '@fontsource/be-vietnam-pro/latin-700.css';
import '@fontsource/be-vietnam-pro/latin-800.css';
import './ui/app.css';
import App from './ui/App';
import { boot, setProvider } from './lib/store';
import { live } from './lib/live';
import { packProvider, type Pack } from './lib/pack';
import { registerPack } from './map/packTiles';

/** VITE_PACK=1: bản dùng thử, mọi dữ liệu nằm cạnh trang và không gọi máy chủ ngoài. */
async function start() {
  const root = createRoot(document.getElementById('root')!);
  let pack: Pack | null = null;
  if (import.meta.env.VITE_PACK) {
    try {
      const r = await fetch('./pack.json'); if (!r.ok) throw new Error('HTTP ' + r.status);
      pack = await r.json();
    } catch { document.getElementById('boot')!.textContent = 'Không tải được dữ liệu Hà Giang. Hãy tải lại trang.'; return; }
    registerPack('./');
    const p = packProvider(pack!); setProvider(p);
    const { seed } = await import('./lib/seed');
    await boot(() => seed(p));
  } else { setProvider(live); await boot(); }
  root.render(<App pack={pack} />);
}
start();
if (import.meta.env.DEV) import('./lib/store').then(m => { (window as any).__app = m; });

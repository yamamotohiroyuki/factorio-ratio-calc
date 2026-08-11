import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { appVersion, collectReleases } from './scripts/release.ts';

// バージョンと更新履歴は git のタグと履歴が正。package.json の version は使わない。
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  define: {
    __APP_VERSION__: JSON.stringify(appVersion()),
    __RELEASES__: JSON.stringify(collectReleases()),
  },
  server: { port: 5180, open: true },
});

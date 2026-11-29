import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // Our own service worker (src/sw.ts) so we can handle Web Push.
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      manifest: {
        name: 'Vasko',
        short_name: 'Vasko',
        description: 'Vask · Rens · Levert',
        lang: 'nb',
        start_url: '/',
        display: 'standalone',
        // The manifest needs literal colours: krem lys and navy from src/styles/tokens.css.
        background_color: '#FFFDF8',
        theme_color: '#1F2E4A',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: {
    environment: 'node',
    env: { TZ: 'Europe/Oslo' },
  },
});

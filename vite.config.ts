import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// base './' damit die App unter heboob.github.io/fibu-trainer/ und lokal gleich laeuft.
export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png', 'icons/*.svg'],
      manifest: {
        name: 'FiBu-Trainer',
        short_name: 'FiBu',
        description: 'Finanzbuchhaltung lernen – Buchungssätze, Kontoarten, Grundfälle. Kurze Lektionen, Serie, Wiederholung.',
        lang: 'de',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#FFFFFF',
        theme_color: '#3358D4',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,ttf,png,svg}'],
        globIgnores: ['**/*.pdf', '**/inter-cyrillic*', '**/inter-greek*', '**/inter-vietnamese*'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallbackDenylist: [/klassisch\.html$/],
      },
    }),
  ],
  build: {
    // Die Lerninhalte (~200 KB JSON) stecken bewusst im Haupt-Bundle.
    chunkSizeWarningLimit: 800,
  },
  test: {
    environment: 'node',
  },
});

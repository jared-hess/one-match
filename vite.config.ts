import { webcrypto } from 'node:crypto';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

if (!globalThis.crypto) {
  Object.defineProperty(globalThis, 'crypto', {
    value: webcrypto
  });
}

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.js',
      registerType: 'autoUpdate',
      includeAssets: [
        'welcome-table.jpg',
        'google-g.png',
        'favicon.svg',
        'apple-touch-icon.svg',
        'pwa-192.svg',
        'pwa-512.svg',
        'starter-photos/*.svg'
      ],
      manifest: {
        name: 'DateJared',
        short_name: 'DateJared',
        description: 'A private, mobile-first dating app experience.',
        theme_color: '#512338',
        background_color: '#faf7f4',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/',
        start_url: '/',
        icons: [
          {
            src: '/pwa-192.svg',
            sizes: '192x192',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          },
          {
            src: '/pwa-512.svg',
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          }
        ]
      }
    })
  ]
});

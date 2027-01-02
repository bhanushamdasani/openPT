import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'icon.svg',
        'favicon-32x32.png',
        'openpt-180.png',
        'openpt-192.png',
        'openpt-512.png',
        'openPT.svg',
        'openPT-on-white.svg',
        'openPT-coach.svg'
      ],
      manifest: {
        id: '/',
        name: 'openPT — Personal Training & Nutrition',
        short_name: 'openPT',
        description: 'Minimalist personal gym tracker, Indian vegetarian diet planner, sleep & weight PWA.',
        lang: 'en',
        dir: 'ltr',
        categories: ['fitness', 'health', 'lifestyle'],
        theme_color: '#040407',
        background_color: '#040407',
        display: 'standalone',
        orientation: 'portrait-primary',
        scope: '/',
        start_url: '/',
        icons: [
          {
            src: 'openpt-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'openpt-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'openpt-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          },
          {
            src: 'icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any'
          }
        ],
        shortcuts: [
          {
            name: 'Start Workout',
            short_name: 'Workout',
            url: '/?tab=workout',
            icons: [{ src: 'openpt-192.png', sizes: '192x192', type: 'image/png' }]
          },
          {
            name: "Today's Diet",
            short_name: 'Diet',
            url: '/?tab=diet',
            icons: [{ src: 'openpt-192.png', sizes: '192x192', type: 'image/png' }]
          },
          {
            name: 'Log Weight',
            short_name: 'Weight',
            url: '/?tab=weight',
            icons: [{ src: 'openpt-192.png', sizes: '192x192', type: 'image/png' }]
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        cleanupOutdatedCaches: true,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/(robots\.txt|sitemap\.xml|llms\.txt)$/, /^\/media\//],
        runtimeCaching: [
          {
            urlPattern: /\/media\/.*\.gif$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'exercise-gifs-cache',
              expiration: {
                maxEntries: 200,
                maxAgeSeconds: 60 * 60 * 24 * 30
              }
            }
          },
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 }
            }
          }
        ]
      }
    })
  ]
});

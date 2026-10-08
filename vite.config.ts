import { defineConfig, loadEnv, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * Google Analytics 4: Google's own gtag.js snippet, written into index.html's <head> in production
 * builds only (VITE_GA_ID in .env.production), so Google's tag checker finds it in the page source.
 * Game events go through src/services/analytics.ts.
 */
function googleTag(id: string | undefined): Plugin {
  return {
    name: 'google-tag',
    apply: 'build',
    transformIndexHtml() {
      if (!id) return [];
      return [
        { tag: 'script', attrs: { async: true, src: `https://www.googletagmanager.com/gtag/js?id=${id}` }, injectTo: 'head-prepend' },
        {
          tag: 'script',
          children: `window.dataLayer = window.dataLayer || [];\n  function gtag(){dataLayer.push(arguments);}\n  gtag('js', new Date());\n\n  gtag('config', '${id}');`,
          injectTo: 'head-prepend',
        },
      ];
    },
  };
}

export default defineConfig(({ mode }) => ({
  base: './',
  server: { port: 5180, strictPort: true },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2000,
    assetsInlineLimit: 0,
  },
  plugins: [
    googleTag(loadEnv(mode, '.', 'VITE_').VITE_GA_ID?.trim()),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null, // registered manually in src/main.ts (production only)
      includeAssets: ['icons/*.svg', 'icons/*.png'],
      manifest: {
        name: 'The Quest for the Miracle',
        short_name: 'The Quest',
        description: 'A peaceful story walk: a traveller follows a light that seems to be calling.',
        theme_color: '#0d1748',
        background_color: '#0d1748',
        display: 'fullscreen',
        orientation: 'landscape',
        start_url: './',
        scope: './',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        // Core shell + the Forest (first chapter) precached; later worlds are cached on first use.
        // (the icons come from includeAssets above; listing them here too precached each one twice)
        globPatterns: ['**/*.{js,css,html,woff2}', 'assets/forest/*', 'assets/traveller/*', 'assets/common/*'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes('/assets/'),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'quest-worlds' },
          },
          {
            urlPattern: ({ url }) => url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com',
            handler: 'CacheFirst',
            options: { cacheName: 'quest-fonts', expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 } },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
}));

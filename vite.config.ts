import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

function normalizeBasePath(raw?: string): string {
  if (!raw || raw === '/') return '/';
  const withLead = raw.startsWith('/') ? raw : `/${raw}`;
  return withLead.endsWith('/') ? withLead : `${withLead}/`;
}

export default defineConfig(() => {
  const base = normalizeBasePath(process.env.VITE_BASE_PATH);

  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'ch05/index.html',
          'assets/aistudio/app_40ff1ce5.js',
          'assets/aistudio/app_f6ca6494.css',
          'assets/aistudio/data_3abc7c9d.js',
          'assets/aistudio/katex_c8154259.css',
        ],
        manifest: {
          id: base,
          name: '天线与电波传播 · 交互式数字教材',
          short_name: '天线与传播',
          description:
            '《天线与电波传播》全十二章交互式数字教材：内置双精度物理计算内核、跨课程方法论总谱与防 AI 代写反演考核系统。',
          theme_color: '#FBFAF7',
          background_color: '#FBFAF7',
          display: 'standalone',
          orientation: 'any',
          scope: base,
          start_url: base,
          lang: 'zh-CN',
          icons: [
            {
              src: 'pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: [
            'field-engraving.webp', 'frontispieces/*.webp', 'spectrum/*.webp',
            'hero3d/*.{webp,jpg}', 'src/assets/images/*.{webp,jpg}', 'assets/*.{webp,jpg}',
            '**/*.{js,css,html,ico,png,svg,woff2}',
          ],
          // The embedded chapter's JS/CSS is already versioned by includeAssets.
          // A second match under assets/ produces conflicting Workbox cache keys.
          globIgnores: ['**/*.map', 'assets/aistudio/*.{js,css}'],
          maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
          runtimeCaching: [
            {
              urlPattern: /\/src\/assets\/images\/.*\.(?:jpg|jpeg|png|webp|avif)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'antenna-renders-cache',
                expiration: {
                  maxEntries: 48,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {statuses: [0, 200]},
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so base-resolved URLs like
      // "<base>src/assets/images/..." still resolve in production builds.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes('node_modules')) {
              if (id.includes('/three/') || id.includes('\\three\\')) {
                return 'vendor-three';
              }
              if (id.includes('/katex/') || id.includes('\\katex\\')) {
                return 'vendor-katex';
              }
              if (id.includes('/lucide-react/') || id.includes('\\lucide-react\\')) {
                return 'vendor-icons';
              }
              if (
                id.includes('/react/') ||
                id.includes('\\react\\') ||
                id.includes('/react-dom/') ||
                id.includes('\\react-dom\\') ||
                id.includes('/scheduler/') ||
                id.includes('\\scheduler\\')
              ) {
                return 'vendor-react';
              }
            }
            return undefined;
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'
import { visualizer } from 'rollup-plugin-visualizer'

const isAnalyze = process.env.ANALYZE === 'true'

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin({ exclude: ['electron'] })],
    build: {
      outDir: 'dist-electron/main',
      rollupOptions: {
        input: resolve(__dirname, 'electron/main/index.ts'),
        external: ['electron'],
      },
    },
    resolve: {
      alias: {
        '@shared': resolve(__dirname, 'shared'),
      },
    },
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: {
      outDir: 'dist-electron/preload',
      rollupOptions: {
        input: resolve(__dirname, 'electron/preload/index.ts'),
      },
    },
  },
  renderer: {
    root: resolve(__dirname, 'electron/renderer'),
    build: {
      outDir: resolve(__dirname, 'dist'),
      sourcemap: process.env.NODE_ENV === 'development',
      chunkSizeWarningLimit: 600,
      rollupOptions: {
        input: {
          index: resolve(__dirname, 'electron/renderer/index.html'),
        },
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              // React core
              if (
                id.includes('/react/') ||
                id.includes('/react-dom/') ||
                id.includes('/react-router')
              ) {
                return 'vendor-react'
              }
              // Radix UI
              if (id.includes('@radix-ui/')) {
                return 'vendor-ui'
              }
              // DnD Kit
              if (id.includes('@dnd-kit/')) {
                return 'vendor-dnd'
              }
              // Mermaid (heavy, lazy-loaded)
              if (id.includes('/mermaid/')) {
                return 'vendor-charts'
              }
              // Utilities
              if (
                id.includes('/date-fns/') ||
                id.includes('/fuse.js/') ||
                id.includes('/json5/') ||
                id.includes('/zustand/')
              ) {
                return 'vendor-utils'
              }
            }
          },
        },
      },
    },
    plugins: [
      react(),
      ...(isAnalyze
        ? [
            visualizer({
              filename: 'bundle-report.html',
              open: true,
              gzipSize: true,
              brotliSize: true,
            }),
          ]
        : []),
    ],
    resolve: {
      alias: {
        '@': resolve(__dirname, 'electron/renderer'),
        '@shared': resolve(__dirname, 'shared'),
        '@components': resolve(__dirname, 'electron/renderer/components'),
        '@pages': resolve(__dirname, 'electron/renderer/pages'),
        '@hooks': resolve(__dirname, 'electron/renderer/hooks'),
        '@store': resolve(__dirname, 'electron/renderer/store'),
        '@lib': resolve(__dirname, 'electron/renderer/lib'),
      },
    },
  },
})

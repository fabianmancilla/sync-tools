import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import electron from 'vite-plugin-electron/simple'
import { resolve } from 'path'

const root = resolve(__dirname, 'electron/renderer')

export default defineConfig({
  root,
  plugins: [
    react(),
    electron({
      main: {
        entry: resolve(__dirname, 'electron/main/index.ts'),
        vite: {
          build: {
            outDir: resolve(__dirname, 'dist-electron/main'),
            rollupOptions: {
              external: ['electron', 'electron-store', 'dotenv', 'fs', 'path'],
            },
          },
        },
      },
      preload: {
        input: resolve(__dirname, 'electron/preload/index.ts'),
        vite: {
          build: {
            outDir: resolve(__dirname, 'dist-electron/preload'),
          },
        },
      },
    }),
  ],
  resolve: {
    alias: {
      '@': root,
      '@shared': resolve(__dirname, 'shared'),
      '@components': resolve(root, 'components'),
      '@pages': resolve(root, 'pages'),
      '@hooks': resolve(root, 'hooks'),
      '@store': resolve(root, 'store'),
      '@lib': resolve(root, 'lib'),
    },
  },
  build: {
    outDir: resolve(__dirname, 'dist'),
    emptyOutDir: true,
  },
})

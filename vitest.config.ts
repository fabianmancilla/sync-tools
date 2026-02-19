import { defineConfig } from 'vitest/config'
import { resolve } from 'path'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['electron/main/**/*.test.ts', 'shared/**/*.test.ts'],
    exclude: ['node_modules', 'dist', 'dist-electron'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['electron/main/services/**/*.ts'],
      exclude: ['**/*.test.ts', '**/__mocks__/**'],
    },
    setupFiles: ['./electron/main/services/__mocks__/setup.ts'],
    testTimeout: 10000,
  },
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
})

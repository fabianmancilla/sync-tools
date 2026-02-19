/// <reference types="vite-plugin-electron/electron-env" />

declare namespace NodeJS {
  interface ProcessEnv {
    VITE_DEV_SERVER_URL: string
    MONDAY_API_TOKEN?: string
    GITHUB_TOKEN?: string
    LINEAR_API_KEY?: string
  }
}

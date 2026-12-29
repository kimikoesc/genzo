/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // libraw-wasm finds its worker and .wasm files next to itself (import.meta.url);
  // Vite's dependency pre-bundling would move it away from them.
  optimizeDeps: { exclude: ['libraw-wasm'] },
  // Our workers lazy-load the RAW decoder, which needs ES module workers.
  worker: { format: 'es' },
  test: {
    // Unit tests cover pure image-processing math, so no DOM environment is needed.
    environment: 'node',
    passWithNoTests: true,
    // e2e/ holds Playwright browser tests (npm run e2e), not Vitest tests.
    include: ['src/**/*.test.ts'],
  },
})

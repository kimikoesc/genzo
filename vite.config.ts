/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    // Unit tests cover pure image-processing math, so no DOM environment is needed.
    environment: 'node',
    passWithNoTests: true,
  },
})

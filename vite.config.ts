import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
export default defineConfig({
  base: './',
  plugins: [react()],
  test: { testTimeout: 60_000, exclude: ['node_modules', 'dist', 'data-raw'] },
  define: { __BUILD__: JSON.stringify(new Date().toISOString().slice(0, 16)) },
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
});

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // In development the API is proxied so auth cookies stay first-party.
    proxy: {
      '/api': {
        target: process.env.VITE_DEV_API_TARGET ?? 'http://localhost:5050',
        changeOrigin: false,
      },
    },
  },
  // React 19 + React Router + Radix are the bulk of the shared chunk (~175 kB gzip).
  build: { chunkSizeWarningLimit: 600 },
  test: { environment: 'node', include: ['src/**/*.test.js'] },
});

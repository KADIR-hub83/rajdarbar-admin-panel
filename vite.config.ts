import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development, API and WebSocket calls are proxied to the backend so no CORS setup is needed.
const target = process.env.VITE_DEV_API ?? 'http://localhost:4000';
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': target, '/ws': { target, ws: true } } },
  build: { sourcemap: false, chunkSizeWarningLimit: 900 },
});

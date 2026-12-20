import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// During local development, /api calls go to the Azure Functions host (func start, port 7071).
export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 800, // Recharts is most of the bundle
  },
  server: {
    proxy: {
      '/api': 'http://localhost:7071',
    },
  },
});

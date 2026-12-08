import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Same-origin architecture: Vite serves the SPA on 3000 and proxies
// /api + /files to the Express backend (internal port 3100).
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        // Keep the Firebase SDK in its own cacheable chunk (Creator Studio only).
        manualChunks: { firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore', 'firebase/database'] }
      }
    }
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
    proxy: {
      '/api': 'http://127.0.0.1:3100',
      '/files': 'http://127.0.0.1:3100'
    }
  }
});

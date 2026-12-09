import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const origin = { name: 'origin', transformIndexHtml: { order: 'pre', handler: (html, ctx) => (ctx.server ? html.replaceAll('__ORIGIN__', 'http://localhost:5173') : html) } };

export default defineConfig({
  plugins: [react(), origin],
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': { target: `http://127.0.0.1:${process.env.API_PORT || 4000}`, changeOrigin: false } },
  },
});

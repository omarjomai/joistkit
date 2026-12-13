import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// `pnpm dev`: the web dev server on WEB_DEV_PORT (default 5173) proxies /api to the API on APP_PORT
// (default 3000). The built app is served by the API on APP_PORT alone.
const webPort = Number(process.env.WEB_DEV_PORT ?? '5173');
const apiPort = process.env.APP_PORT ?? '3000';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: webPort,
    strictPort: true,
    proxy: { '/api': `http://localhost:${apiPort}` },
  },
});

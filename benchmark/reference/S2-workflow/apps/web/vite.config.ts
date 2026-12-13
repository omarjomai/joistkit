import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // `pnpm dev` in apps/web talks to the server on port 3000.
    proxy: { '/api': 'http://localhost:3000' },
  },
});

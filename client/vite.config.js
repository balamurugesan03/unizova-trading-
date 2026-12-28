import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Public path of the production build: https://unizova.com/aitrading. For a domain of its own, build with BASE_PATH=/
// The server reads the path from the built index.html, so it is only ever set here. The dev server stays at /.
const basePath = `/${(process.env.BASE_PATH ?? '/aitrading').replace(/^\/+|\/+$/g, '')}/`.replace('//', '/');

export default defineConfig(({ command }) => ({
  base: command === 'build' ? basePath : '/',
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:5000',
      '/ws': { target: 'ws://localhost:5000', ws: true },
    },
  },
}));

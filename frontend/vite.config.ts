import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Dev/preview proxy mirrors production nginx (/api/ and /uploads/ -> backend),
// so the frontend can always use same-origin relative URLs and the httpOnly
// auth cookie works without CORS in every environment.
const proxy = {
  '/api': 'http://localhost:4000',
  '/uploads': 'http://localhost:4000',
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy,
  },
  preview: {
    port: 4173,
    proxy,
  },
});

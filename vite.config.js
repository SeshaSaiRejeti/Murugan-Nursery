import { defineConfig } from 'vite';
import { sitePages } from './build/site-plugin.js';

export default defineConfig({
  appType: 'mpa',
  plugins: [sitePages()],
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 },
  build: { target: 'es2022' },
});

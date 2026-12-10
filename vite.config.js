import { defineConfig } from 'vite';
import { sitePages } from './build/site-plugin.js';

// BASE_PATH lets the same build run at a sub-path, e.g. /Murugan-Nursery/ on GitHub Pages.
export default defineConfig({
  base: process.env.BASE_PATH || '/',
  appType: 'mpa',
  plugins: [sitePages()],
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 },
  build: { target: 'es2022' },
});

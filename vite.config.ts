import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { execSync } from 'node:child_process';

function buildId(): string {
  const sha = process.env.GITHUB_SHA?.slice(0, 7);
  if (sha) return sha;
  try {
    return execSync('git rev-parse --short HEAD').toString().trim();
  } catch {
    return 'local';
  }
}

// GitHub Pages serves the game under /GSTLValt/ (see .github/workflows/pages.yml).
export default defineConfig({
  base: process.env.PAGES_BASE ?? '/',
  plugins: [react()],
  define: {
    __BUILD_ID__: JSON.stringify(buildId()),
    __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
    hmr: false,
  },
});

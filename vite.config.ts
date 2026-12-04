import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const labBackend = process.env.MUKAEB_LAB_BACKEND_URL;
const labKey = process.env.MUKAEB_LAB_PROXY_KEY;

export default defineConfig({
  base: './',
  plugins: [react()],
  optimizeDeps: { include: ['pixi.js', '@pixi/3d', '@pixi/3d/webgl', 'three', 'spacetimedb'] },
  server: {
    fs: { deny: ['.env', '.env.*', '*.{crt,pem,key}', '**/.git/**', '**/.social-exports/**', '**/.integration-lab/**', '**/server/integrations/**'] },
    watch: { ignored: ['**/.social-exports/**', '**/.integration-lab/**'] },
    proxy: labBackend && labKey ? { '/api/integrations': { target: labBackend, configure(proxy) {
      proxy.on('proxyReq', (request) => request.setHeader('x-mukaeb-lab', labKey));
    } } } : undefined,
  },
});

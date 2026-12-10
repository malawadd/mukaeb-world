import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { worldPreviewProxy } from './server/worldPreviewProxy.ts';

const labBackend = process.env.MUKAEB_LAB_BACKEND_URL;
const labKey = process.env.MUKAEB_LAB_PROXY_KEY;

function localSealPreviewEnv() {
  const env = loadEnv('seal-preview', process.cwd(), 'MUKAEB_SEAL_PREVIEW_');
  const portFlag = process.argv.indexOf('--port');
  const port = portFlag === -1 ? process.argv.find((value) => value.startsWith('--port='))?.slice(7) : process.argv[portFlag + 1];
  if (!port || port !== env.MUKAEB_SEAL_PREVIEW_PORT || !env.MUKAEB_SEAL_PREVIEW_HOST || !env.MUKAEB_SEAL_PREVIEW_DATABASE) return;
  return {
    'import.meta.env.VITE_PROFILE_MODE': JSON.stringify('spacetime'),
    'import.meta.env.VITE_SPACETIME_HOST': JSON.stringify(env.MUKAEB_SEAL_PREVIEW_HOST),
    'import.meta.env.VITE_SPACETIME_DATABASE': JSON.stringify(env.MUKAEB_SEAL_PREVIEW_DATABASE),
    'import.meta.env.VITE_SEAL_PREVIEW_ISSUANCE': JSON.stringify('1'),
  };
}

export default defineConfig(({ command, isPreview }) => ({
  base: './',
  plugins: [react()],
  define: command === 'serve' && !isPreview ? localSealPreviewEnv() : undefined,
  optimizeDeps: { include: ['pixi.js', '@pixi/3d', '@pixi/3d/webgl', '@pixi/3d/extras', 'three', 'spacetimedb'] },
  preview: { allowedHosts: ['world-eth.mukaeb.com'], proxy: worldPreviewProxy },
  server: {
    fs: { deny: ['.env', '.env.*', '*.{crt,pem,key}', '**/.git/**', '**/.evidence/**', '**/.social-exports/**', '**/.integration-lab/**',
      '**/.story-worker/**', '**/server/integrations/**', '**/server/market/**', '**/server/story/**'] },
    watch: { ignored: ['**/.evidence/**', '**/.social-exports/**', '**/.integration-lab/**', '**/.story-worker/**'] },
    proxy: labBackend && labKey ? { '^/api/(integrations|market)(?:/|$)': { target: labBackend, configure(proxy) {
      proxy.on('proxyReq', (request) => request.setHeader('x-mukaeb-lab', labKey));
    } } } : undefined,
  },
}));

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  optimizeDeps: { include: ['pixi.js', '@pixi/3d', '@pixi/3d/webgl', 'three', 'spacetimedb'] },
});

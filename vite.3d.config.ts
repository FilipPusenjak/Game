import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// The game in 3D is a page of its own (dist/3d/index.html). It is built after the first game and leaves that alone.
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  build: { emptyOutDir: false, rollupOptions: { input: '3d/index.html' } },
});

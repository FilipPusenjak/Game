import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// The look test of the new Mars: a page of its own (dist/look/index.html).
export default defineConfig({
  plugins: [viteSingleFile()],
  build: { emptyOutDir: false, rollupOptions: { input: 'look/index.html' } },
});

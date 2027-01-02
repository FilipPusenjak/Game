import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// The new Mars is a page of its own (dist/epic/index.html). The land beside it (world.bin) is made by scripts/bake.ts.
export default defineConfig({
  plugins: [viteSingleFile()],
  build: { emptyOutDir: false, rollupOptions: { input: 'epic/index.html' } },
});

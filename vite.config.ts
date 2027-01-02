import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// The finished game is packed into one web page (dist/index.html),
// so it can be opened or shared without a server.
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  // Some checks play whole games, and need more than the usual five seconds on a busy computer.
  test: { testTimeout: 240_000 },
});

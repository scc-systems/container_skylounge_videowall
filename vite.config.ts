import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset paths, so the built site works from any folder or sub-path.
  base: './',
  // Shown on the page. The Docker build sets these from `git describe`.
  define: {
    __VERSION__: JSON.stringify(process.env.VERSION ?? 'dev'),
    __COMMIT__: JSON.stringify((process.env.COMMIT ?? 'dev').slice(0, 7)),
  },
  build: {
    target: 'es2022',
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        help: resolve(import.meta.dirname, 'help.html'),
        wall: resolve(import.meta.dirname, 'wall.html'),
      },
    },
  },
});

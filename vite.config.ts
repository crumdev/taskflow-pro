import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: 'src',
  css: {
    postcss: {
      plugins: [tailwindcss({ config: path.join(projectRoot, 'tailwind.config.js') }), autoprefixer()],
    },
  },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    assetsInlineLimit: 100000000,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
  },
  plugins: [viteSingleFile({ removeViteModuleLoader: true })],
});

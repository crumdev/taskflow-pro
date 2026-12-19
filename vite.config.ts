import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

function serveBuiltServiceWorker(): Plugin {
  return {
    name: 'taskflow-serve-sw',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== '/sw.js') {
          next();
          return;
        }
        try {
          const body = readFileSync(path.join(projectRoot, 'dist/sw.js'));
          res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache');
          res.end(body);
        } catch {
          next();
        }
      });
    },
  };
}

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
  plugins: [viteSingleFile({ removeViteModuleLoader: true }), serveBuiltServiceWorker()],
});

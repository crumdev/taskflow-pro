import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const projectRoot = path.dirname(fileURLToPath(new URL('../package.json', import.meta.url)));

mkdirSync(path.join(projectRoot, 'dist'), { recursive: true });

await build({
  configFile: false,
  root: projectRoot,
  publicDir: false,
  build: {
    outDir: path.join(projectRoot, 'dist'),
    emptyOutDir: false,
    sourcemap: false,
    lib: {
      entry: path.join(projectRoot, 'src/sw.ts'),
      formats: ['iife'],
      name: 'TaskFlowServiceWorker',
      fileName: () => 'sw.js',
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
});

console.log('Wrote dist/sw.js');

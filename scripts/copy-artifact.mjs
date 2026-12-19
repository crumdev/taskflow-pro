import { copyFileSync, existsSync } from 'node:fs';

const source = 'dist/index.html';
if (!existsSync(source)) {
  console.error('dist/index.html is missing. Run vite build first.');
  process.exit(1);
}

copyFileSync(source, 'taskflow-pro.html');
copyFileSync(source, 'index.html');

const worker = 'dist/sw.js';
if (!existsSync(worker)) {
  console.error('dist/sw.js is missing. Run the service worker build first.');
  process.exit(1);
}
copyFileSync(worker, 'sw.js');
console.log('Wrote taskflow-pro.html, index.html, and sw.js');

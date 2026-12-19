import { copyFileSync, existsSync } from 'node:fs';

const source = 'dist/index.html';
if (!existsSync(source)) {
  console.error('dist/index.html is missing. Run vite build first.');
  process.exit(1);
}

copyFileSync(source, 'taskflow-pro.html');
copyFileSync(source, 'index.html');
console.log('Wrote taskflow-pro.html and index.html');

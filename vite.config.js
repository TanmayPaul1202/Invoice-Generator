import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// PDF.js and Tesseract load these at run time; serving them ourselves keeps files off third-party servers.
const copies = [
  ...['cmaps', 'standard_fonts', 'wasm', 'iccs'].map((d) => [`pdfjs-dist/${d}`, `pdfjs/${d}`]),
  ['tesseract.js/dist/worker.min.js', 'tesseract/worker.min.js'],
  ...['simd-lstm', 'relaxedsimd-lstm', 'lstm'].map((v) => [`tesseract.js-core/tesseract-core-${v}.wasm.js`, `tesseract/tesseract-core-${v}.wasm.js`]),
];
if (!process.env.VITEST) for (const [from, to] of copies) {
  if (!existsSync(`public/${to}`)) { mkdirSync(`public/${to}`.replace(/\/[^/]+$/, ''), { recursive: true }); cpSync(`node_modules/${from}`, `public/${to}`, { recursive: true }); }
}

export default defineConfig({
  base: './',
  plugins: [react()],
  build: { outDir: 'build', chunkSizeWarningLimit: 1500 },
  test: { include: ['tests/*.test.js'] },
});

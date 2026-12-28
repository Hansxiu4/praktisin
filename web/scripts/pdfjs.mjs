/* Menyalin data pdf.js (cMap, font standar, pembaca gambar, profil warna) dari node_modules ke public/pdfjs/<versi>/, supaya dimuat
   dari domain sendiri. Dijalankan otomatis sebelum `npm run dev` dan `npm run build`; hasilnya tidak masuk git. Lisensinya ikut disalin.
   Mesin skrip PDF (quickjs) sengaja tidak disalin: skrip di dalam PDF tidak pernah dijalankan. */
import { cpSync, readFileSync, rmSync } from 'node:fs';
import { basename, join } from 'node:path';

const asal = 'node_modules/pdfjs-dist', { version } = JSON.parse(readFileSync(join(asal, 'package.json'), 'utf8'));
rmSync('public/pdfjs', { recursive: true, force: true });
for (const d of ['cmaps', 'standard_fonts', 'wasm', 'iccs'])
  cpSync(join(asal, d), join('public/pdfjs', version, d), { recursive: true, filter: (f) => !/\.js$/.test(f) && !/quickjs/i.test(basename(f)) });
cpSync(join(asal, 'LICENSE'), join('public/pdfjs', version, 'LICENSE'));
console.log(`pdf.js ${version}: data disalin ke public/pdfjs/`);

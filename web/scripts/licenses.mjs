/* Menyusun public/licenses/THIRD_PARTY_LICENSES.txt dari dependensi produksi (npm ls --omit=dev).
   Pemakaian: node scripts/licenses.mjs. Jalankan ulang setelah menambah atau memperbarui dependensi.
   Paket biner khusus platform yang hanya dipakai saat build (@img/*, @next/swc-*) dan @napi-rs/canvas (pdf.js di Node) tidak ikut ke situs, jadi dilewati. */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const SKIP = /^(@img\/|@next\/swc-|@napi-rs\/)/;
const dirs = execFileSync('npm', ['ls', '--omit=dev', '--all', '--parseable'], { encoding: 'utf8' }).trim().split('\n').slice(1);
const seen = new Map();
for (const d of dirs) {
  const p = JSON.parse(readFileSync(join(d, 'package.json'), 'utf8'));
  const id = `${p.name}@${p.version}`;
  if (SKIP.test(p.name) || seen.has(id)) continue;
  const lic = typeof p.license === 'string' ? p.license : JSON.stringify(p.licenses || p.license || 'UNKNOWN');
  const files = [d, ...(existsSync(join(d, 'licenses')) ? readdirSync(join(d, 'licenses'), { recursive: true }).map((f) => join(d, 'licenses', f)) : [])]
    .flatMap((p) => (statSync(p).isDirectory() ? p === d ? readdirSync(d).map((f) => join(d, f)) : [] : [p])).filter((p) => /^(licen[cs]e|copying|notice)/i.test(basename(p)) && statSync(p).isFile()).sort();
  const text = files.map((f) => readFileSync(f, 'utf8').trim()).join('\n\n');
  seen.set(id, { id, lic, repo: typeof p.repository === 'string' ? p.repository : p.repository?.url || '', text });
}
const list = [...seen.values()].sort((a, b) => a.id.localeCompare(b.id));
const out = [
  'Lisensi pustaka pihak ketiga yang dipakai Praktisin',
  '(dibuat oleh scripts/licenses.mjs dari dependensi produksi; jangan diedit manual)',
  '',
  ...list.map((x) => `- ${x.id} (${x.lic})`),
  '',
  ...list.flatMap((x) => ['='.repeat(78), `${x.id}  |  ${x.lic}${x.repo ? '  |  ' + x.repo : ''}`, '='.repeat(78), x.text || `(Paket tidak menyertakan berkas lisensi; lisensi: ${x.lic})`, '']),
].join('\n');
writeFileSync('public/licenses/THIRD_PARTY_LICENSES.txt', out);
console.log(`${list.length} paket ditulis ke public/licenses/THIRD_PARTY_LICENSES.txt`);

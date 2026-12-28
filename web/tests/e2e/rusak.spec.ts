/* File rusak, terpotong, kosong, palsu, dan bersandi diberikan ke SETIAP tool file: semuanya harus ditolak dengan alasan, tanpa galat di
   halaman dan tanpa hasil. Tool baru yang menerima file otomatis ikut diuji lewat `accept` di registry. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { TOOLS, toolHref, type FileKind } from '../../src/lib/tools/registry';
import { dng } from '../contoh/dng';
import { jpg, png, sudut } from '../contoh/gambar';
import { polos } from '../contoh/pdf';
import { video } from '../contoh/video';
import { xlsx } from '../contoh/xlsx';
import { zip } from '../contoh/zip';
import { buka, hasil, utama } from './gambar.bantu';
import { guard } from './helpers';

const contoh = (n: string) => readFileSync(join(__dirname, '../contoh', n)), W = 200, H = 120, warna = sudut(W, H);
const webp = async (page: Page) => Buffer.from(await page.evaluate(async () => {
  const c = document.createElement('canvas');
  c.width = 200;
  c.height = 120;
  const g = c.getContext('2d')!;
  for (let i = 0; i < 200; i += 5) { g.fillStyle = `hsl(${i * 7} 80% 50%)`; g.fillRect(i, 0, 5, 120 - i / 3); }
  const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/webp', 0.9));
  return btoa(String.fromCharCode(...new Uint8Array(await b!.arrayBuffer())));
}), 'base64');
const utuh = async (j: FileKind, page: Page, b: Browser): Promise<Buffer> => {
  switch (j) {
    case 'jpg': return jpg({ w: W, h: H, warna });
    case 'png': return png({ w: W, h: H, titik: warna });
    case 'webp': return webp(page);
    case 'heic': return contoh('heic/arah-6.heic');
    case 'dng': return dng({ w: W, h: H, warna });
    case 'pdf': return polos('Halaman', 4);
    case 'zip': return zip([{ nama: 'a.txt', isi: 'isi '.repeat(300) }, { nama: 'b.bin', isi: Buffer.alloc(700, 5), cara: 0 }]);
    case 'xlsx': return xlsx({ A: [['Nama'], ['Ani'], ['Budi']] });
    case 'csv': return Buffer.from('Nama;Nomor\nAni;1');
    default: return video(b, { wadah: j as 'mp4' | 'mov' | 'webm' });
  }
};
const ALASAN = /rusak|terpotong|kosong|bukan|tidak bisa dibuka|tidak bisa dibaca|tidak dikenal|belum bisa|belum didukung|tidak lengkap|Pilih file/i;

for (const [t, j] of TOOLS.flatMap((x) => (x.accept?.kinds ?? []).map((k) => [x, k] as const)))
  test(`${t.slug}, ${j}: file rusak, terpotong, kosong, palsu, dan bersandi ditolak dengan alasan`, async ({ page, browser }) => {
    const ok = guard(page), F: [string, Buffer][] = [];
    await buka(page, toolHref(t));
    const b = await utuh(j, page, browser);
    // CSV yang terpotong tetap CSV yang sah, jadi tidak bisa dikenali
    if (j !== 'csv') for (const p of [20, 50, 95]) F.push([`potong-${p}.${j}`, b.subarray(0, Math.floor(b.length * p / 100))]);
    F.push([`kosong.${j}`, Buffer.alloc(0)], [`palsu.${j}`, Buffer.from([1, 2, 3, 0, 5, 6, 7, 8, 9, 250, 251, 252, ...Array(300).fill(17)])]);
    if (j === 'pdf') F.push(['sandi.pdf', contoh('sandi/aes-256.pdf')], ['dibatasi.pdf', contoh('sandi/batas-tanpa-sandi.pdf')]);
    if (j === 'xlsx') F.push(['sandi.xlsx', Buffer.from('d0cf11e0a1b11ae1' + '00'.repeat(600), 'hex')]);
    if (j === 'zip') { const z = Buffer.from(b); for (let i = 0; (i = z.indexOf('PK\x01\x02', i, 'latin1')) >= 0; i += 4) z[i + 8] |= 1; F.push(['sandi.zip', z]); }
    for (const [name, buffer] of F) {
      await buka(page, toolHref(t));
      if (t.id === 'zip') await page.getByRole('radio', { name: 'Buka ZIP' }).check({ force: true });
      if (t.id === 'sertifikatmassal') await page.getByRole('radio', { name: 'File CSV atau Excel' }).check({ force: true });
      await page.locator('.tb input[type=file]').first().setInputFiles({ name, buffer, mimeType: 'application/octet-stream' });
      const pesan = page.locator('.tb .bad, .tb .bk-e, .tb .bk-n').filter({ hasText: name.startsWith('sandi') || name.startsWith('dibatasi') ? /sandi|dibatasi|membatasi/i : ALASAN });
      // sandi pembuka ditanyakan, bukan ditolak
      await expect(name === 'sandi.pdf' ? page.getByLabel('Sandi untuk membuka file ini') : pesan.first(), name).toBeVisible();
      const u = utama(page);
      if (await u.count()) await expect(u, name).toBeDisabled();
      await expect(hasil(page), name).toHaveCount(0);
    }
    ok();
  });

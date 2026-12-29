/* Nomor dan Watermark PDF, Kunci PDF, dan ZIP. Semua file dibuat tests/contoh/, tanpa data orang sungguhan. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { PDFDocument } from '@cantoo/pdf-lib';
import { expect, test, type Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { png } from '../contoh/gambar';
import { pdf, polos } from '../contoh/pdf';
import { zip } from '../contoh/zip';
import { baris, buka, hasil, jejak, pilih, proses, unduh, utama, type F } from './gambar.bantu';
import { at, guard } from './helpers';

const NOMOR = '/tools/nomor-watermark-pdf/', KUNCI = '/tools/kunci-pdf/', ZIP = '/tools/zip/';
const f = (name: string, buffer: Buffer, mimeType = 'application/pdf'): F => ({ name, buffer, mimeType });
const sandi = (n: string) => readFileSync(join(__dirname, '../contoh/sandi', n + '.pdf'));
const radio = (page: Page, nama: string, kelompok?: string) => (kelompok ? page.getByRole('group', { name: kelompok }) : page).getByRole('radio', { name: nama, exact: true }).check({ force: true });
const pratinjau = (page: Page) => page.locator('.nw-k .ap-l[data-ada=ada] canvas');
/** Bagian pratinjau yang berwarna tertentu: jumlah pikselnya dan titik tengahnya (0 sampai 1). */
const warna = (page: Page, apa: 'merah' | 'biru') => pratinjau(page).evaluate((k: HTMLCanvasElement, apa) => {
  const { width: w, height: h } = k, d = k.getContext('2d')!.getImageData(0, 0, w, h).data;
  let n = 0, x = 0, y = 0;
  for (let i = 0; i < d.length; i += 4) {
    const [r, g, b] = [d[i], d[i + 1], d[i + 2]];
    if (apa === 'merah' ? r > 180 && g < 110 && b < 110 : b > 170 && r < 90 && g < 130) { n++; x += (i / 4) % w; y += Math.floor(i / 4 / w); }
  }
  return { n, x: n && x / n / w, y: n && y / n / h };
}, apa);
const kosong = (n: number, putar = 0) => pdf(Array.from({ length: n }, () => ({ teks: ' ', isi: '\n1 g 0 0 300 400 re f', putar })));

/* ---------- Nomor dan watermark ---------- */

test('Nomor PDF: pratinjau mengikuti posisi dan halaman, sampul dilewati, dan hasilnya lengkap', async ({ page }) => {
  const ok = guard(page);
  await buka(page, NOMOR);
  await expect(utama(page)).toBeDisabled();
  await pilih(page, [f('lap.pdf', kosong(3, 90))]);
  await radio(page, 'Merah');
  await radio(page, 'Besar', 'Ukuran nomor');
  await radio(page, 'Kanan atas');
  await expect(async () => { const w = await warna(page, 'merah'); expect(w.n).toBeGreaterThan(10); expect(w.x).toBeGreaterThan(0.8); expect(w.y).toBeLessThan(0.2); }).toPass();
  await radio(page, 'Kiri bawah');
  await expect(async () => { const w = await warna(page, 'merah'); expect(w.n).toBeGreaterThan(10); expect(w.x).toBeLessThan(0.2); expect(w.y).toBeGreaterThan(0.8); }).toPass();
  await page.getByLabel('Lewati halaman pertama').check();
  await expect(page.locator('.nw-g span')).toHaveText('Halaman 1 dari 3, tanpa nomor');
  await expect(async () => expect((await warna(page, 'merah')).n).toBe(0)).toPass();
  await page.getByRole('button', { name: 'Halaman berikutnya' }).click();
  await expect(page.locator('.nw-g span')).toHaveText('Halaman 2 dari 3');
  await expect(async () => expect((await warna(page, 'merah')).n).toBeGreaterThan(10)).toPass();
  await proses(page);
  const r = await unduh(page, 'Unduh lap-bernomor.pdf'), d = await PDFDocument.load(new Uint8Array(r.isi));
  expect(d.getPages().map((p) => p.getRotation().angle)).toEqual([90, 90, 90]);
  await radio(page, 'Tengah bawah');
  await expect(hasil(page)).toHaveCount(0);
  ok();
});

test('Nomor PDF: contoh di pilihan format mengikuti jumlah halaman PDF, angka awal, dan sampul', async ({ page }) => {
  const ok = guard(page), O = page.locator('#nw-format option'), dua = async (a: string, b: string) => { await expect(O.nth(3)).toHaveText(a); await expect(O.nth(4)).toHaveText(b); };
  await buka(page, NOMOR);
  await dua('1 / total', 'Halaman 1 dari total');
  await pilih(page, [f('a.pdf', polos('A', 4))]);
  await dua('1 / 4', 'Halaman 1 dari 4');
  await page.locator('#nw-format').selectOption('dari');
  await page.locator('#nw-mulai').fill('15');
  await dua('15 / 18', 'Halaman 15 dari 18');
  await page.getByLabel('Lewati halaman pertama').check();
  await dua('15 / 17', 'Halaman 15 dari 17');
  await expect(page.locator('#nw-format')).toHaveValue('dari');
  await pilih(page, [f('b.pdf', polos('B', 12))]);
  await dua('15 / 25', 'Halaman 15 dari 25');
  ok();
});

test('Watermark: teks dan logo terlihat di pratinjau, isian yang salah dijelaskan', async ({ page }) => {
  const ok = guard(page);
  await buka(page, NOMOR);
  await pilih(page, [f('b.pdf', kosong(1))]);
  await radio(page, 'Watermark');
  await radio(page, 'Merah');
  await page.locator('#nw-pekat').fill('100');
  await expect(async () => { const w = await warna(page, 'merah'); expect(w.n).toBeGreaterThan(500); expect(Math.abs(w.x - 0.5)).toBeLessThan(0.06); expect(Math.abs(w.y - 0.5)).toBeLessThan(0.06); }).toPass();
  await page.getByLabel('Teks', { exact: true }).last().fill('cap 印');
  await expect(page.locator('#nw-kurang')).toHaveText('Huruf 印 belum bisa dipakai. Ganti atau hapus.');
  await expect(utama(page)).toBeDisabled();
  await radio(page, 'Logo');
  await expect(page.locator('#nw-kurang')).toHaveText('Pilih gambar logonya.');
  await page.locator('#nw-logo').setInputFiles([f('logo.png', png({ w: 80, h: 40, titik: () => [20, 60, 230] }), 'image/png')]);
  await expect(async () => { const w = await warna(page, 'biru'); expect(w.n).toBeGreaterThan(2000); expect(Math.abs(w.x - 0.5)).toBeLessThan(0.03); }).toPass();
  await proses(page);
  expect((await unduh(page, 'Unduh b-watermark.pdf')).isi.subarray(0, 5).toString()).toBe('%PDF-');
  await page.locator('#nw-logo').setInputFiles([f('palsu.png', Buffer.from('bukan gambar'), 'image/png')]);
  await expect(page.locator('.nw-v .bk-e')).toContainText('bukan gambar');
  ok();
});

test('Nomor PDF: angka awal yang salah dan PDF rusak tidak menghasilkan file', async ({ page }) => {
  await buka(page, NOMOR);
  await pilih(page, [f('a.pdf', polos('A', 2))]);
  for (const s of ['', 'abc', '0', '100000']) {
    await page.locator('#nw-mulai').fill(s);
    await expect(utama(page)).toBeDisabled();
  }
  await expect(page.locator('#nw-kurang')).toHaveText('Isi angka awal nomor halaman.');
  await page.locator('#nw-mulai').fill('15');
  await expect(utama(page)).toBeEnabled();
  await pilih(page, [f('rusak.pdf', polos('A', 2).subarray(0, 300))]);
  await expect(baris(page)).toContainText('terpotong');
  await expect(utama(page)).toBeDisabled();
});

/* ---------- Kunci PDF ---------- */

test('Kunci PDF: dua sandi harus sama, hasilnya AES-256, dan tidak ada sandi yang tertinggal', async ({ page }) => {
  const ok = guard(page);
  await buka(page, KUNCI);
  await pilih(page, [f('slip.pdf', polos('Rahasia', 2))]);
  const p = page.locator('#kn-p');
  await page.getByLabel('Sandi baru').fill('pendek');
  await expect(p).toContainText('Minimal 8 karakter. Makin panjang');
  await page.getByLabel('Sandi baru').fill('Kucing 99 biru');
  await page.getByLabel('Ketik sandi sekali lagi').fill('Kucing 99 birU');
  await expect(p).toHaveText('Kedua sandi belum sama.');
  await expect(utama(page)).toBeDisabled();
  await page.getByLabel('Ketik sandi sekali lagi').fill('Kucing 99 biru');
  await expect(p).toHaveText('Kedua sandi sama.');
  await expect(page.locator('#kn-satu')).toHaveAttribute('type', 'password');
  await page.getByLabel('Tampilkan sandi').check();
  await expect(page.locator('#kn-satu')).toHaveAttribute('type', 'text');
  await proses(page);
  const r = await unduh(page, 'Unduh slip-terkunci.pdf'), b = new Uint8Array(r.isi);
  expect(r.isi.toString('latin1')).toContain('/AESV3');
  await expect(PDFDocument.load(b)).rejects.toThrow(/encrypted/);
  await expect(PDFDocument.load(b, { password: 'kucing 99 biru' })).rejects.toThrow();
  expect((await PDFDocument.load(b, { password: 'Kucing 99 biru' })).getPageCount()).toBe(2);
  expect(await jejak(page)).not.toContain('Kucing');
  ok();
});

test('Kunci PDF: sandi lama diganti, dan PDF yang dibatasi pemiliknya ditolak', async ({ page }) => {
  await buka(page, KUNCI);
  await pilih(page, [f('lama.pdf', sandi('aes-128'))]);
  await page.getByLabel('Sandi untuk membuka file ini').fill('rahasia');
  await page.getByRole('button', { name: 'Buka', exact: true }).click();
  await expect(page.getByText('PDF ini sudah punya sandi.')).toBeVisible();
  await page.getByLabel('Sandi baru').fill('sandi baru 1');
  await page.getByLabel('Ketik sandi sekali lagi').fill('sandi baru 1');
  await proses(page);
  const b = new Uint8Array((await unduh(page, 'Unduh lama-terkunci.pdf')).isi);
  await expect(PDFDocument.load(b, { password: 'rahasia' })).rejects.toThrow();
  expect((await PDFDocument.load(b, { password: 'sandi baru 1' })).getPageCount()).toBe(2);
  await pilih(page, [f('batas.pdf', sandi('batas-tanpa-sandi'))]);
  await expect(baris(page).locator('.bad')).toBeVisible();
  await expect(utama(page)).toBeDisabled();
});

const bukaSandi = async (page: Page, s: string) => { await page.getByLabel('Sandi untuk membuka file ini').fill(s); await page.getByRole('button', { name: 'Buka', exact: true }).click(); };

test('Lepas sandi: hanya sesudah sandinya benar, hasilnya terbuka tanpa sandi, dan sandinya tidak tertinggal', async ({ page }) => {
  const ok = guard(page), lepas = page.getByRole('radio', { name: 'Lepas sandi' });
  await buka(page, KUNCI);
  await pilih(page, [f('polos.pdf', polos('A'))]);
  await expect(baris(page)).toContainText('1 halaman');
  await expect(lepas).toHaveCount(0);
  await pilih(page, [f('slip.pdf', sandi('aes-256'))]);
  await bukaSandi(page, 'keliru');
  await expect(page.getByText('Sandinya belum cocok.')).toBeVisible();
  await expect(lepas).toHaveCount(0);
  await expect(utama(page)).toBeDisabled();
  await bukaSandi(page, 'rahasia');
  await expect(page.getByRole('radio', { name: 'Ganti sandi' })).toBeChecked();
  await lepas.check({ force: true });
  await expect(page.locator('#kn-satu')).toHaveCount(0);
  await expect(page.locator('.tb')).toContainText('Siapa pun bisa membuka hasilnya.');
  await expect(utama(page)).toHaveText('Lepas Sandi');
  await proses(page);
  await expect(hasil(page).getByRole('heading')).toHaveText('PDF tanpa sandi siap');
  const r = await unduh(page, 'Unduh slip-tanpa-sandi.pdf'), d = await PDFDocument.load(new Uint8Array(r.isi));
  expect([d.isEncrypted, d.getPageCount()]).toEqual([false, 2]);
  expect(r.isi.toString('latin1')).not.toMatch(/\/Encrypt|AESV3/);
  expect(await jejak(page)).not.toMatch(/rahasia|slip/);
  // hasil lama hilang saat pilihannya diubah, dan mengunci tetap bisa
  await page.getByRole('radio', { name: 'Ganti sandi' }).check({ force: true });
  await expect(hasil(page)).toHaveCount(0);
  await expect(utama(page)).toBeDisabled();
  await page.getByLabel('Sandi baru').fill('sandi baru 1');
  await page.getByLabel('Ketik sandi sekali lagi').fill('sandi baru 1');
  await proses(page);
  await expect(PDFDocument.load(new Uint8Array((await unduh(page, 'Unduh slip-terkunci.pdf')).isi))).rejects.toThrow(/encrypted/);
  // file berikutnya tidak mewarisi pilihan Lepas sandi
  await lepas.check({ force: true });
  await pilih(page, [f('lain.pdf', sandi('rc4-128'))]);
  await bukaSandi(page, 'rahasia');
  await expect(page.getByRole('radio', { name: 'Ganti sandi' })).toBeChecked();
  ok();
});

test('Lepas sandi: PDF yang dibatasi pemiliknya tetap ditolak walau sandi pembukanya benar', async ({ page }) => {
  await buka(page, KUNCI);
  for (const n of ['batas-aes-256', 'batas-rc4']) {
    await pilih(page, [f(`${n}.pdf`, sandi(n))]);
    await bukaSandi(page, 'rahasia');
    await expect(baris(page).locator('.bad')).toContainText('dibatasi pemiliknya');
    await expect(page.getByRole('radio', { name: 'Lepas sandi' })).toHaveCount(0);
    await expect(utama(page)).toBeDisabled();
  }
});

test('Lepas sandi: dengan keyboard, target sentuh cukup, lolos axe, dan rapi di 360 sampai 1440 px', async ({ page }) => {
  await buka(page, KUNCI);
  await pilih(page, [f('slip.pdf', sandi('aes-128'))]);
  await page.getByLabel('Sandi untuk membuka file ini').fill('rahasia');
  await page.keyboard.press('Enter');
  await page.getByRole('radio', { name: 'Ganti sandi' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Lepas sandi' })).toBeChecked();
  for (const width of [360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width}`).toBeLessThanOrEqual(0);
    for (const l of await page.locator('.tb-gaya label').all()) expect((await l.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  expect((await new AxeBuilder({ page }).include('.tp').analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
  await utama(page).focus();
  await page.keyboard.press('Enter');
  await expect(hasil(page).getByRole('heading')).toBeFocused();
});

/* ---------- ZIP ---------- */

const bukaZip = async (page: Page, isi: Buffer, nama = 'a.zip') => { await radio(page, 'Buka ZIP'); await pilih(page, [f(nama, isi, 'application/zip')]); };

test('ZIP: membuat arsip yang isinya sama persis, dengan nama kembar dan file kosong', async ({ page }) => {
  const ok = guard(page), teks = Buffer.from('data mentah '.repeat(5000));
  await buka(page, ZIP);
  await pilih(page, [f('a.txt', teks, 'text/plain'), f('kosong.txt', Buffer.alloc(0), 'text/plain'), f('foto é.pdf', polos('A'))]);
  await pilih(page, [f('a.txt', Buffer.from('lain'), 'text/plain')]);
  await expect(baris(page)).toHaveCount(4);
  await page.getByLabel('Nama ZIP').fill('syarat: lamaran.zip');
  await proses(page);
  const r = await unduh(page, /^Unduh/), z = unzipSync(new Uint8Array(r.isi));
  expect(r.nama).toBe('syarat- lamaran.zip');
  expect(Object.keys(z)).toEqual(['a.txt', 'kosong.txt', 'foto é.pdf', 'a (2).txt']);
  expect(Buffer.from(z['a.txt']).equals(teks)).toBe(true);
  expect(r.isi.length).toBeLessThan(5000);
  ok();
});

test('ZIP: melihat isi, mencari, mengunduh satu file, dan menandai yang berbahaya', async ({ page }) => {
  const ok = guard(page);
  await buka(page, ZIP);
  await bukaZip(page, zip([{ nama: '../../luar.txt', isi: 'aman' }, { nama: 'undangan.pdf.apk', isi: 'x' }, ...Array.from({ length: 150 }, (_, i) => ({ nama: `data/no-${i}.csv`, isi: `isi ${i}` }))]));
  await expect(page.locator('#zp-h')).toHaveText('152 file di dalam ZIP');
  await expect(page.locator('.zp')).toContainText('1 file bisa menjalankan program.');
  await expect(page.locator('.zp')).toContainText('1 nama dibersihkan.');
  await expect(page.locator('.zp .bad')).toContainText('Menyamar sebagai PDF');
  await expect(page.locator('.zp .bk-l > li')).toHaveCount(100);
  await page.getByRole('button', { name: 'Tampilkan 52 file lagi' }).click();
  await expect(page.locator('.zp .bk-l > li')).toHaveCount(152);
  await page.getByLabel('Cari nama file').fill('no-14');
  await expect(page.locator('.zp .bk-l > li')).toHaveCount(11);
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Unduh data/no-149.csv' }).click()]);
  expect([d.suggestedFilename(), readFileSync(await d.path(), 'utf8')]).toEqual(['no-149.csv', 'isi 149']);
  await page.getByLabel('Cari nama file').fill('luar');
  await expect(page.locator('.zp .bk-l > li b')).toHaveText('luar.txt');
  ok();
});

for (const [nama, isi, pesan] of [
  ['bersandi', () => zip([{ nama: 'a', isi: 'x', tanda: 1 }]), /memakai sandi/],
  ['RAR', () => Buffer.from('Rar!\x1a\x07\x01\0isi', 'latin1'), /file RAR, bukan ZIP/],
  ['bom ZIP', () => zip([{ nama: 'a', isi: Buffer.alloc(60 * 1024 ** 2) }]), /bom ZIP/],
  ['terpotong', () => zip([{ nama: 'a', isi: 'x'.repeat(900) }]).subarray(0, 60), /rusak atau terpotong/],
  ['kosong', () => Buffer.alloc(0), /0 byte/],
] as const)
  test(`ZIP ${nama} ditolak dengan penjelasan`, async ({ page }) => {
    const ok = guard(page);
    await buka(page, ZIP);
    await bukaZip(page, isi());
    await expect(baris(page).locator('.bad')).toHaveText(pesan);
    await expect(page.locator('.zp')).toHaveCount(0);
    ok();
  });

test('ZIP: isi yang rusak tidak diunduh, dan bom berukuran bohong dihentikan', async ({ page }) => {
  await buka(page, ZIP);
  const b = zip([{ nama: 'a.txt', isi: 'halo dunia', cara: 0 }, { nama: 'bom.txt', isi: Buffer.alloc(80 * 1024 ** 2), ukuran: 5 }]);
  b[38] ^= 1;
  await bukaZip(page, b);
  await page.getByRole('button', { name: 'Unduh a.txt' }).click();
  await expect(page.locator('.zp .bk-e')).toContainText('tidak cocok');
  await page.getByRole('button', { name: 'Unduh bom.txt' }).click();
  await expect(page.locator('.zp .bk-e')).toContainText('bom ZIP');
});

/* ---------- akses dan tata letak ---------- */

for (const w of [360, 1440])
  test(`${w} px: tampilan terisi rapi dan lolos axe`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 });
    for (const [url, siapkan] of [
      [NOMOR, async () => { await pilih(page, [f('a.pdf', polos('A', 3))]); await radio(page, 'Keduanya'); await expect(pratinjau(page)).toBeVisible(); }],
      [KUNCI, async () => { await pilih(page, [f('a.pdf', polos('A'))]); await page.getByLabel('Sandi baru').fill('abc'); await expect(page.locator('#kn-p')).toHaveClass('bad'); }],
      [ZIP, () => bukaZip(page, zip([{ nama: 'folder/sangat/dalam/' + 'nama-panjang-'.repeat(9) + '.exe', isi: 'x' }, { nama: 'b.txt', isi: 'y' }]))],
    ] as const) {
      await page.goto(at(url));
      await page.waitForLoadState('networkidle');
      await siapkan();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), url).toBeLessThanOrEqual(0);
      expect((await new AxeBuilder({ page }).include('.tp').analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].html}`), url).toEqual([]);
    }
  });

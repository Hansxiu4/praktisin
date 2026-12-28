/* Atur PDF dan PDF ke Gambar. Semua PDF dibuat tests/contoh/, tanpa data orang sungguhan. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { PDFDocument } from '@cantoo/pdf-lib';
import { expect, test, type Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { jpegInfo, pngDpi, pngSize } from '../../src/lib/export/bytes';
import { jpg, sudut } from '../contoh/gambar';
import { aliran, bertaut, formulir, nomorLain, pdf, polos } from '../contoh/pdf';
import { baris, buka, hasil, piksel, pilih, proses, unduh, utama, type F } from './gambar.bantu';
import { at, guard, pemilihFile } from './helpers';

const ATUR = '/tools/atur-pdf/', GAMBAR = '/tools/pdf-ke-gambar/';
const f = (name: string, buffer: Buffer): F => ({ name, buffer, mimeType: 'application/pdf' });
const kunci = (n: string) => readFileSync(join(__dirname, '../contoh/sandi', n + '.pdf'));
/** Halaman ke-i selebar 100 + i pt, jadi urutannya terbaca dari lebarnya. */
const lebar = (n: number) => pdf(Array.from({ length: n }, (_, i) => ({ teks: `H${i + 1}`, kotak: [0, 0, 100 + i, 200] })));
const kartu = (page: Page) => page.locator('.ap-g > li');
const alat = (page: Page, nama: string) => page.locator('.ap-t').getByRole('button', { name: nama, exact: true });
const cara = (page: Page, nama: string) => page.getByRole('radio', { name: nama, exact: true }).check({ force: true });
const susunan = async (b: Buffer) => (await PDFDocument.load(new Uint8Array(b))).getPages().map((p) => `${p.getWidth() - 99}${p.getRotation().angle ? `@${p.getRotation().angle}` : ''}`).join(' ');
const urutan = async (page: Page) => (await kartu(page).getByRole('checkbox').evaluateAll((L) => L.map((e) => e.getAttribute('aria-label')!.match(/asal (\d+)/)![1]))).join(' ');
const zip = async (page: Page) => { const z = unzipSync(new Uint8Array((await unduh(page, 'Unduh Semua (ZIP)')).isi)); return Object.entries(z).map(([n, b]) => [n, Buffer.from(b)] as const); };

/* ---------- Atur PDF ---------- */

test('Atur PDF: gambar kecil, putar, hapus, urutkan, Urungkan dan Ulangi, lalu satu PDF', async ({ page }) => {
  const ok = guard(page);
  await buka(page, ATUR);
  await pilih(page, [f('laporan.pdf', lebar(6))]);
  await expect(kartu(page)).toHaveCount(6);
  await expect(page.locator('.ap-l[data-ada=ada]')).toHaveCount(6);
  expect(await page.locator('.ap-l').evaluateAll((L) => L.every((e) => { const a = e.getBoundingClientRect(), b = e.querySelector('canvas')!.getBoundingClientRect(); return b.top >= a.top - 1 && b.bottom <= a.bottom + 1 && Math.abs(b.width / b.height - 0.5) < 0.05; })), 'gambar kecil utuh').toBe(true);
  await expect(utama(page)).toBeDisabled();
  await expect(page.locator('#ap-kurang')).toHaveText('Belum ada yang diubah.');
  await kartu(page).nth(1).getByRole('checkbox').check();
  await alat(page, 'Putar kanan').click();
  await kartu(page).nth(1).getByRole('checkbox').uncheck();
  await kartu(page).nth(4).getByRole('checkbox').check();
  await alat(page, 'Hapus').click();
  await expect(kartu(page)).toHaveCount(5);
  await kartu(page).nth(4).getByRole('checkbox').check();
  await page.getByLabel('Pindahkan ke urutan').fill('1');
  await page.getByRole('button', { name: 'Pindah', exact: true }).click();
  expect(await urutan(page)).toBe('6 1 2 3 4');
  await alat(page, 'Ke belakang').click();
  expect(await urutan(page)).toBe('1 6 2 3 4');
  await alat(page, 'Urungkan').click();
  await alat(page, 'Urungkan').click();
  await alat(page, 'Urungkan').click();
  expect(await urutan(page)).toBe('1 2 3 4 5 6');
  await alat(page, 'Ulangi').click();
  await alat(page, 'Ulangi').click();
  expect(await urutan(page)).toBe('6 1 2 3 4');
  await proses(page);
  const r = await unduh(page, 'Unduh laporan-diatur.pdf');
  expect(await susunan(r.isi)).toBe('6 1 2@90 3 4');
  ok();
});

test('Atur PDF: Shift memilih berurutan, seret memindahkan pilihan, dan Ctrl+Z mengurungkan', async ({ page }) => {
  await buka(page, ATUR);
  await pilih(page, [f('a.pdf', lebar(6))]);
  // Chrome membatalkan seretan bila gambar kecilnya baru selesai dimuat tepat saat seretan dimulai
  await expect(page.locator('.ap-l[data-ada=ada]')).toHaveCount(6);
  await kartu(page).nth(0).locator('label').click();
  await kartu(page).nth(1).locator('label').click({ modifiers: ['Shift'] });
  await expect(page.locator('.ap-u')).toContainText('6 halaman, 2 dipilih');
  await kartu(page).nth(0).dragTo(kartu(page).nth(3));
  expect(await urutan(page)).toBe('3 4 1 2 5 6');
  await kartu(page).nth(0).getByRole('checkbox').focus();
  await page.keyboard.press('ControlOrMeta+z');
  expect(await urutan(page)).toBe('1 2 3 4 5 6');
  await expect(page.locator('.ap-s')).toHaveText('Diurungkan.');
});

for (const [nama, isi, jadi] of [
  ['Halaman terpilih', null, { 'a-diatur.pdf': '2 4' }],
  ['Per rentang', ['#ap-rentang', '1-3, 5'], { 'a-hal-1-3.pdf': '1 2 3', 'a-hal-5.pdf': '5' }],
  ['Tiap beberapa halaman', ['#ap-tiap', '2'], { 'a-hal-1-2.pdf': '1 2', 'a-hal-3-4.pdf': '3 4', 'a-hal-5.pdf': '5' }],
  ['Satu file per halaman', null, { 'a-hal-1.pdf': '1', 'a-hal-2.pdf': '2', 'a-hal-3.pdf': '3', 'a-hal-4.pdf': '4', 'a-hal-5.pdf': '5' }],
] as const)
  test(`Atur PDF: simpan sebagai ${nama}`, async ({ page }) => {
    const ok = guard(page);
    await buka(page, ATUR);
    await pilih(page, [f('a.pdf', lebar(5))]);
    await kartu(page).nth(1).getByRole('checkbox').check();
    await kartu(page).nth(3).getByRole('checkbox').check();
    await cara(page, nama);
    if (isi) await page.locator(isi[0]).fill(isi[1]);
    await proses(page);
    const L = Object.keys(jadi).length > 1 ? await zip(page) : [['a-diatur.pdf', (await unduh(page, 'Unduh a-diatur.pdf')).isi] as const];
    expect(Object.fromEntries(await Promise.all(L.map(async ([n, b]) => [n, await susunan(b)])))).toEqual(jadi);
    ok();
  });

test('Atur PDF: rentang yang salah dijelaskan, dan hasil lama hilang saat susunan berubah', async ({ page }) => {
  await buka(page, ATUR);
  await pilih(page, [f('a.pdf', lebar(4))]);
  await cara(page, 'Per rentang');
  await expect(page.locator('#ap-rentang-p')).toContainText('Tiap bagian menjadi satu PDF');
  await page.locator('#ap-rentang').fill('3-9');
  await expect(page.locator('#ap-rentang-p')).toHaveText('Halaman 9 tidak ada. PDF ini punya 4 halaman.');
  await expect(utama(page)).toBeDisabled();
  await page.locator('#ap-rentang').fill('1-2, 3-4');
  await proses(page);
  await kartu(page).nth(0).getByRole('checkbox').check();
  await expect(hasil(page)).toBeVisible();
  await alat(page, 'Putar kiri').click();
  await expect(hasil(page)).toBeHidden();
});

test('Atur PDF: PDF 600 halaman hanya menggambar yang terlihat, dan yang jauh dilepas', async ({ page }) => {
  await buka(page, ATUR);
  await pilih(page, [f('buku.pdf', polos('B', 600))]);
  await expect(kartu(page)).toHaveCount(600);
  await expect(page.locator('.ap-l[data-ada=ada]').first()).toBeVisible();
  const isi = () => page.locator('.ap-l canvas').evaluateAll((L) => (L as HTMLCanvasElement[]).flatMap((k, i) => (k.width ? [i] : [])));
  expect((await isi()).length).toBeLessThan(80);
  await page.locator('.ap-g').evaluate((e) => { e.scrollTop = e.scrollHeight; });
  await expect(kartu(page).nth(599).locator('.ap-l')).toHaveAttribute('data-ada', 'ada');
  const L = await isi();
  expect(L.length).toBeLessThan(80);
  expect(L[0]).toBeGreaterThan(300);
});

/* ---------- sandi, batasan, dan file bermasalah di kedua tool ---------- */

for (const url of [ATUR, GAMBAR]) {
  test(`${url}: sandi, batasan pemilik, rusak, kosong, dan bukan PDF`, async ({ page }) => {
    const ok = guard(page);
    await buka(page, url);
    await pilih(page, [f('kunci.pdf', kunci('aes-256'))]);
    const sandi = page.getByLabel('Sandi untuk membuka file ini');
    await sandi.fill('keliru');
    await page.getByRole('button', { name: 'Buka', exact: true }).click();
    await expect(page.getByText('Sandinya belum cocok.')).toBeVisible();
    await expect(utama(page)).toBeDisabled();
    for (const [n, b, pesan] of [
      ['batas.pdf', kunci('batas-tanpa-sandi'), 'dibatasi pemiliknya'],
      ['potong.pdf', polos('A', 9).subarray(0, 1500), 'terpotong'],
      ['kosong.pdf', Buffer.alloc(0), 'kosong'],
      ['palsu.pdf', Buffer.from('bukan pdf sama sekali'), 'bukan PDF'],
      ['foto.pdf', jpg({ w: 8, h: 8, warna: sudut(8, 8) }), 'Gambar ke PDF'],
    ] as const) {
      await pilih(page, [f(n, b)]);
      await expect(baris(page)).toContainText(n);
      await expect(baris(page).locator('.bad')).toContainText(pesan);
      await expect(utama(page)).toBeDisabled();
    }
    ok();
  });

  test(`${url}: rapi, tanpa pelanggaran axe, dan file dipilih lewat keyboard`, async ({ page }) => {
    await buka(page, url);
    await page.locator('.tb input[type=file]').focus();
    const c = await pemilihFile(page, () => page.keyboard.press('Space'));
    await c.setFiles([f('a.pdf', lebar(4))]);
    await expect(baris(page)).toContainText('4 halaman, siap');
    if (url === ATUR) { await cara(page, 'Per rentang'); await kartu(page).nth(1).getByRole('checkbox').check(); await expect(page.locator('.ap-l[data-ada=ada]')).toHaveCount(4); }
    for (const w of [360, 390, 768, 1440]) {
      await page.setViewportSize({ width: w, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${w} px`).toBeLessThanOrEqual(0);
      const kecil = await page.locator('.tb button:visible, .tb .inp:visible, .tb label.btn').evaluateAll((L) => L.filter((e) => { const r = e.getBoundingClientRect(); return r.height < 44 || r.width < 44; }).map((e) => e.outerHTML.slice(0, 80)));
      expect(kecil, `${w} px`).toEqual([]);
    }
    expect((await new AxeBuilder({ page }).include('.tb').analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
  });
}

test('Atur PDF: PDF bersandi terbuka, bisa disusun, dan hasilnya tanpa sandi', async ({ page }) => {
  await buka(page, ATUR);
  await pilih(page, [f('kunci.pdf', kunci('aes-256'))]);
  await page.getByLabel('Sandi untuk membuka file ini').fill('rahasia');
  await page.keyboard.press('Enter');
  await expect(kartu(page).first()).toBeVisible();
  await expect(page.getByText('Hasilnya tidak bersandi.')).toBeVisible();
  await alat(page, 'Pilih semua').click();
  await alat(page, 'Putar kanan').click();
  await proses(page);
  expect((await PDFDocument.load(new Uint8Array((await unduh(page, 'Unduh kunci-diatur.pdf')).isi))).isEncrypted).toBe(false);
});

/* ---------- PDF ke Gambar ---------- */

test('PDF ke Gambar: JPG dan PNG, dpi benar, arah halaman berotasi benar, dan ZIP', async ({ page }) => {
  const ok = guard(page);
  await buka(page, GAMBAR);
  await pilih(page, [f('brosur.pdf', pdf([{ teks: 'A' }, { teks: 'B', putar: 90 }, { teks: 'C' }]))]);
  await page.locator('#pg-hal').fill('1-2');
  await page.getByRole('radio', { name: 'PNG' }).check({ force: true });
  await proses(page);
  const z = await zip(page);
  expect(z.map(([n]) => n)).toEqual(['brosur-hal-1.png', 'brosur-hal-2.png']);
  expect(z.map(([, b]) => [pngSize(b), pngDpi(b)])).toEqual([[{ w: 625, h: 833 }, 150], [{ w: 833, h: 625 }, 150]]);
  // sudut halaman contoh: merah kiri bawah, hijau kanan bawah, biru kiri atas; putar 90 searah jarum jam memindahkan semuanya
  const warna = async (b: Buffer) => { const { w, h, d } = await piksel(page, b); return [[20, 20], [w - 20, 20], [20, h - 20], [w - 20, h - 20]].map(([x, y]) => [...d.subarray((y * w + x) * 4, (y * w + x) * 4 + 3)].join()); };
  const M = '255,0,0', H = '0,153,0', B = '0,0,255', P = '255,255,255';
  expect(await warna(z[0][1])).toEqual([B, P, M, H]);
  expect(await warna(z[1][1])).toEqual([M, B, H, P]);
  await page.getByRole('radio', { name: 'JPG' }).check({ force: true });
  await page.getByRole('radio', { name: '300 dpi' }).check({ force: true });
  await page.locator('#pg-hal').fill('3');
  await proses(page);
  const j = await unduh(page, 'Unduh brosur-hal-3.jpg');
  expect(jpegInfo(j.isi)).toMatchObject({ w: 1250, h: 1667, dpi: 300 });
  ok();
});

test('PDF ke Gambar: halaman yang terlalu besar dinyatakan gagal, yang lain tetap jadi', async ({ page }) => {
  await buka(page, GAMBAR);
  await pilih(page, [f('campur.pdf', pdf([{ teks: 'Kecil' }, { teks: 'A2', kotak: [0, 0, 1191, 1684] }]))]);
  await page.getByRole('radio', { name: '600 dpi' }).check({ force: true });
  await proses(page);
  await expect(hasil(page).locator('.bk-e')).toContainText('Halaman 2 tidak ikut. Pada 600 dpi halaman ini menjadi 9.925 x 14.033 px, melebihi batas 50 MP.');
  await expect(hasil(page).getByRole('heading')).toHaveText('1 gambar siap');
});

for (const [apa, sama] of [['satu halaman', false], ['banyak halaman', true]] as const)
  test(`PDF ke Gambar: gambar rusak yang dipakai ${apa} diberi peringatan, bukan hilang diam-diam`, async ({ page }) => {
    const L = nomorLain(5), x = (b: Buffer) => aliran(b.toString('latin1'), '/Type/XObject/Subtype/Image/Width 64/Height 64/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode');
    const hal = (teks: string, n: number) => ({ teks, isi: 'q 100 0 0 100 100 150 cm /G Do Q', sumber: `/XObject<</G ${L + n} 0 R>>` });
    // halaman 1 utuh; 2 rusak; sisanya memakai gambar rusak yang sama, atau gambar yang utuh
    const b = pdf([hal('1', 0), hal('2', 1), hal('3', sama ? 1 : 0), hal('4', sama ? 1 : 0), hal('5', 0)], { lain: [x(jpg({ w: 64, h: 64, warna: sudut(64, 64) })), x(Buffer.from('ini bukan jpg'))] });
    await buka(page, GAMBAR);
    await proses(page, [f('g.pdf', b)]);
    await expect(hasil(page).locator('.bk-e')).toHaveCount(1);
    await expect(hasil(page).locator('.bk-e b')).toHaveText(sama ? 'g-hal-2.jpg, g-hal-3.jpg, g-hal-4.jpg.' : 'g-hal-2.jpg.');
  });

test('PDF ke Gambar: isian formulir tampil, skrip tidak berjalan, dan cMap dari situs sendiri', async ({ page }) => {
  const ok = guard(page), L = nomorLain(1), cmap: number[] = [];
  page.on('dialog', () => { throw new Error('skrip PDF berjalan'); });
  page.on('response', (r) => { if (r.url().includes('/pdfjs/') && r.url().includes('/cmaps/')) cmap.push(r.status()); });
  await buka(page, GAMBAR);
  await proses(page, [f('formulir.pdf', formulir())]);
  const g = await piksel(page, (await unduh(page, 'Unduh formulir-hal-1.jpg')).isi), p = ((Math.round((400 - 270) / 72 * 150)) * g.w + Math.round(50 / 72 * 150)) * 4;
  expect(g.d[p] > 200 && g.d[p + 1] < 60 && g.d[p + 2] > 200, 'kotak centang ungu').toBe(true);
  await proses(page, [f('taut.pdf', bertaut())]);
  const jepang = pdf([{ teks: 'J', isi: 'BT /F9 24 Tf 60 100 Td <88C088C0> Tj ET' }].map((h) => ({ ...h, sumber: '' })), {
    lain: [`<</Type/Font/Subtype/Type0/BaseFont/Mincho/Encoding/90ms-RKSJ-H/DescendantFonts[${L + 1} 0 R]>>`, `<</Type/Font/Subtype/CIDFontType0/BaseFont/Mincho/CIDSystemInfo<</Registry(Adobe)/Ordering(Japan1)/Supplement 2>>/FontDescriptor ${L + 2} 0 R>>`, '<</Type/FontDescriptor/FontName/Mincho/Flags 4/FontBBox[0 -200 1000 900]/ItalicAngle 0/Ascent 800/Descent -200/CapHeight 700/StemV 80>>'],
  });
  await proses(page, [f('jepang.pdf', Buffer.from(jepang.toString('latin1').replace('/F1 3 0 R', `/F9 ${L} 0 R`), 'latin1'))]);
  expect(cmap.length).toBeGreaterThan(0);
  expect(cmap.every((s) => s === 200)).toBe(true);
  ok();
});

test('PDF ke Gambar: Batal menghentikan proses tanpa hasil, lalu bisa diulang', async ({ page }) => {
  await buka(page, GAMBAR);
  await pilih(page, [f('buku.pdf', polos('B', 200))]);
  await page.getByRole('radio', { name: '300 dpi' }).check({ force: true });
  await utama(page).click();
  await page.getByRole('button', { name: 'Batal' }).click();
  await expect(page.getByText('Dibatalkan. Tidak ada hasil yang disimpan.')).toBeVisible();
  await expect(hasil(page)).toBeHidden();
  await expect(utama(page)).toBeFocused();
  await page.locator('#pg-hal').fill('200');
  await proses(page);
  await expect(hasil(page)).toContainText('buku-hal-200.jpg');
});

test('halaman tool PDF tidak memuat pdf.js sebelum PDF dipilih', async ({ page }) => {
  const L: string[] = [];
  page.on('request', (r) => L.push(r.url()));
  await page.goto(at(ATUR));
  await page.waitForLoadState('networkidle');
  const awal = L.length;
  await pilih(page, [f('a.pdf', lebar(1))]);
  await expect(page.locator('.ap-l[data-ada=ada]')).toHaveCount(1);
  expect(L.length).toBeGreaterThan(awal);
});

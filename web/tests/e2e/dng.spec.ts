/* DNG ke JPG, PNG, atau PDF. DNG-nya dibuat tests/contoh/dng.ts: sensor Bayer dengan empat bidang warna. */
import { readdirSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { PDFDict, PDFDocument, PDFName, PDFRawStream } from '@cantoo/pdf-lib';
import { expect, test, type Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { dng, type OpsiDng } from '../contoh/dng';
import { jpg } from '../contoh/gambar';
import { baris, buka, f, foto, gambarPng, hasil, jejak, piksel, pilih, proses, tahanWorker, tanpaOffscreen, unduh, utama } from './gambar.bantu';
import { at, guard, pemilihFile } from './helpers';

const DNG = '/tools/dng-ke-jpg/', W = 96, H = 64;
const M = [220, 30, 30], HJ = [30, 170, 60], B = [30, 60, 200], K = [235, 200, 40];
const bidang = (a: number[], b: number[], c: number[], d: number[], w = W, h = H) => (x: number, y: number) => (y < h / 2 ? (x < w / 2 ? a : b) : x < w / 2 ? c : d);
const raw = (nama: string, o: Partial<OpsiDng> = {}) => f(nama, dng({ w: W, h: H, warna: bidang(M, HJ, B, K), ...o }));
/** JPG "kamera" sengaja berwarna lain, supaya terlihat sumber mana yang dipakai. */
const pratinjau = (w = W, h = H) => ({ jpg: Buffer.from(jpg({ w, h, warna: bidang([10, 10, 10], [240, 240, 240], [240, 240, 240], [10, 10, 10], w, h), gps: true })), w, h });
const sudut4 = async (page: Page, isi: Buffer) => {
  const p = await piksel(page, isi);
  return { w: p.w, h: p.h, L: [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]].map(([x, y]) => [...p.d.subarray((Math.floor(y * p.h) * p.w + Math.floor(x * p.w)) * 4).subarray(0, 4)]) };
};
/** Pengolahan RAW memberi kurva nada, jadi yang dibandingkan adalah kanal terkuat dan terlemahnya. */
const mirip = (a: number[], b: number[]) => {
  const urut = (c: number[]) => [0, 1, 2].sort((i, j) => c[j] - c[i]);
  return urut(a)[0] === urut(b)[0] && urut(a)[2] === urut(b)[2] && Math.max(...a.slice(0, 3)) - Math.min(...a.slice(0, 3)) > 60;
};
const wasm = (page: Page) => { const L: string[] = []; page.on('request', (r) => { if (r.url().includes('.wasm')) L.push(r.url()); }); return L; };
const radio = (page: Page, nama: string) => page.getByRole('radio', { name: nama, exact: true }).check({ force: true });

for (const cadangan of [false, true])
  test(`DNG ke JPG: resolusi menurut metadata, tegak dan miring, tanpa info kamera${cadangan ? ' (tanpa OffscreenCanvas)' : ''}`, async ({ page }) => {
    if (cadangan) await tanpaOffscreen(page);
    const ok = guard(page), L = wasm(page);
    await buka(page, DNG);
    await expect(page.locator('.tb')).toContainText('bisa berbeda dari aplikasi kamera');
    expect(L, 'pengolah RAW tidak ikut dimuat di awal').toEqual([]);
    await pilih(page, [1, 3, 6, 8].map((o) => raw(`arah${o}.dng`, { orient: o })));
    await expect(baris(page).nth(2)).toContainText('64 x 96 px');
    await proses(page);
    const zip = unzipSync((await unduh(page, 'Unduh Semua (ZIP)')).isi);
    for (const [o, harap] of [[1, [M, HJ, B, K]], [3, [K, B, HJ, M]], [6, [B, M, K, HJ]], [8, [HJ, K, M, B]]] as const) {
      const isi = Buffer.from(zip[`arah${o}.jpg`]), r = await sudut4(page, isi);
      expect([r.w, r.h], String(o)).toEqual(o < 5 ? [W, H] : [H, W]);
      for (const [i, w] of harap.entries()) expect(mirip(r.L[i], w), `arah ${o} bidang ${i}: ${r.L[i]} seharusnya mirip ${w}`).toBe(true);
      expect(isi.toString('latin1')).not.toMatch(/RAHASIA|GPS/);
    }
    expect(L.filter((u) => /jxl|threads|gpu/.test(u)), 'hanya varian satu utas yang kecil').toEqual([]);
    expect(await jejak(page)).not.toMatch(/arah/);
    ok();
  });

test('DNG ke PNG dan PDF: resolusi penuh, satu halaman per foto', async ({ page }) => {
  await buka(page, DNG);
  await pilih(page, [raw('a.dng'), raw('b.dng', { orient: 6 })]);
  await radio(page, 'PNG');
  await proses(page);
  const p = await sudut4(page, (await unduh(page, 'Unduh b.png')).isi);
  expect([p.w, p.h]).toEqual([H, W]);
  await radio(page, 'PDF');
  await expect(hasil(page)).toHaveCount(0);
  await proses(page);
  const { nama, isi } = await unduh(page, 'Unduh PDF');
  expect(nama).toBe('foto.pdf');
  const doc = await PDFDocument.load(isi);
  expect(doc.getPageCount()).toBe(2);
  const ukuran = doc.context.enumerateIndirectObjects().flatMap(([, o]) => (o instanceof PDFRawStream && o.dict.get(PDFName.of('Subtype')) === PDFName.of('Image') ? [[o.dict.get(PDFName.of('Width')), o.dict.get(PDFName.of('Height'))].join('x')] : []));
  expect(ukuran.sort()).toEqual([`${H}x${W}`, `${W}x${H}`]);
  expect(doc.getPage(0).node.Resources()).toBeInstanceOf(PDFDict);
  expect(isi.toString('latin1')).not.toMatch(/RAHASIA/);
});

test('Pakai warna kamera: hanya ditawarkan bila pratinjaunya penuh, dan JPG-nya dipakai apa adanya', async ({ page }) => {
  await buka(page, DNG);
  await pilih(page, [raw('kecil.dng', { pratinjau: pratinjau(48, 32) })]);
  await expect(utama(page)).toBeEnabled();
  await expect(page.getByRole('radio', { name: 'Pakai warna kamera' })).toHaveCount(0);
  await pilih(page, [raw('penuh.dng', { pratinjau: pratinjau() }), raw('miring.dng', { pratinjau: pratinjau(), orient: 6 })]);
  await expect(page.getByRole('radio', { name: 'Olah dari RAW' })).toBeChecked();
  await radio(page, 'Pakai warna kamera');
  await proses(page);
  await expect(hasil(page).locator('li').filter({ hasText: 'kecil.jpg' })).toContainText('tidak punya JPG kamera beresolusi penuh');
  const { isi } = await unduh(page, 'Unduh penuh.jpg'), a = await sudut4(page, isi), asli = await sudut4(page, pratinjau().jpg);
  expect(a.L).toEqual(asli.L);
  expect(isi.toString('latin1')).not.toMatch(/RAHASIA/);
  const m = await sudut4(page, (await unduh(page, 'Unduh miring.jpg')).isi);
  expect([m.w, m.h]).toEqual([H, W]);
  expect(m.L.map((c) => c[0] > 128)).toEqual([true, false, false, true]);
  await radio(page, 'Olah dari RAW');
  await proses(page);
  expect(mirip((await sudut4(page, (await unduh(page, 'Unduh penuh.jpg')).isi)).L[0], M)).toBe(true);
});

test('DNG terpotong, palsu, RAW lain, dan JPG ditolak dengan pesan; yang lain tetap jadi', async ({ page }) => {
  await buka(page, DNG);
  const b = raw('x').buffer;
  await pilih(page, [
    raw('baik.dng'), f('putus.dng', b.subarray(0, b.length - 6000)), f('palsu.dng', Buffer.concat([b.subarray(0, 420), Buffer.alloc(300, 7)])),
    f('canon.cr2', Buffer.from('II*\0\x10\0\0\0CR\x02\0', 'latin1')), f('biasa.dng', foto()), f('teks.dng', Buffer.from('halo dunia')),
  ]);
  await expect(baris(page).nth(1).locator('.bad')).toContainText('terpotong');
  await expect(baris(page).nth(2).locator('.bad')).toContainText(/terpotong|rusak/);
  await expect(baris(page).nth(3).locator('.bad')).toContainText('Adobe DNG Converter');
  await expect(baris(page).nth(4).locator('.bad')).toContainText('sudah berformat JPG. Ganti akhiran namanya menjadi .jpg');
  await expect(baris(page).nth(5).locator('.bad')).toContainText('bukan gambar');
  await proses(page);
  await expect(hasil(page)).toContainText('1 JPG siap diunduh');
});

test('varian JPEG XL dimuat hanya saat ada file yang memakainya, dan data rusaknya menjadi pesan', async ({ page }) => {
  const L = wasm(page), jxl = () => L.filter((u) => /jxl/.test(u));
  await buka(page, DNG);
  await proses(page, [raw('biasa.dng')]);
  expect(jxl()).toEqual([]);
  await proses(page, [raw('jxl.dng', { kompresi: 52546 })]);
  expect(jxl().length).toBeGreaterThan(0);
  for (const u of jxl()) expect(u).toMatch(/flashraw_simd_jxl/);
  await expect(hasil(page)).toContainText('1 JPG siap diunduh');
  await expect(hasil(page)).toContainText(/jxl\.dng.*(rusak|terpotong|belum didukung)/s);
});

test('hanya varian pengolah RAW yang dipakai yang ikut terbit', () => {
  const L = readdirSync('out/_next/static/media').filter((f) => /^flashraw.*\.wasm$/.test(f)).map((f) => f.split('.')[0]).sort();
  expect(L).toEqual(['flashraw', 'flashraw_simd', 'flashraw_simd_jxl']);
});

test('DNG: Batal menghentikan proses, daftar tetap ada, dan bisa dijalankan lagi', async ({ page }) => {
  await tahanWorker(page);
  await buka(page, DNG);
  await pilih(page, [raw('a.dng')]);
  await utama(page).click();
  await page.getByRole('button', { name: 'Batal' }).click();
  await expect(baris(page)).toHaveCount(1);
  await expect(utama(page)).toBeFocused();
  await page.evaluate(() => { (window as unknown as { __tahan: boolean }).__tahan = false; });
  await proses(page);
  await expect(hasil(page)).toContainText('a.jpg');
});

test('DNG: pengolah gagal dimuat memberi pesan yang jelas', async ({ page }) => {
  await page.route('**/*.wasm', (r) => r.abort());
  await buka(page, DNG);
  await pilih(page, [raw('a.dng')]);
  await expect(baris(page).nth(0).locator('.bad')).toContainText('gagal dimuat');
  await expect(utama(page)).toBeDisabled();
});

for (const url of ['/tools/png-ke-jpg/', '/tools/gambar-ke-pdf/', '/tools/gabung-pdf/', '/tools/heic-ke-jpg/'])
  test(`foto DNG di ${url}: tombol pindah membawa filenya lewat memori`, async ({ page }) => {
    const ok = guard(page);
    await buka(page, url);
    await page.locator('.tb input[type=file]').first().setInputFiles([raw('kamera.dng'), f('layar.png', gambarPng())]);
    await page.getByRole('button', { name: 'Buka di DNG ke JPG' }).click();
    await expect(page).toHaveURL(at(DNG));
    await expect(baris(page)).toHaveCount(1);
    await proses(page);
    await expect(hasil(page)).toContainText('kamera.jpg');
    ok();
  });

test('DNG: dipakai tanpa tetikus, dan hasilnya lolos axe', async ({ page, browserName }) => {
  await buka(page, DNG);
  await page.locator('.tb input[type=file]').focus();
  const pilihan = await pemilihFile(page, () => page.keyboard.press(browserName === 'webkit' ? 'Space' : 'Enter'));
  await pilihan.setFiles([raw('a.dng', { pratinjau: pratinjau() })]);
  await expect(utama(page)).toBeEnabled();
  await utama(page).focus();
  await page.keyboard.press('Enter');
  await expect(hasil(page).getByRole('heading')).toBeFocused();
  const { violations } = await new AxeBuilder({ page }).include('.tb').analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join()}`)).toEqual([]);
});

/* Kompres Gambar. Fotonya dibuat canvas di halaman uji, sisanya oleh tests/contoh/gambar.ts. */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { apng, icc, png } from '../contoh/gambar';
import { baris, buka, f, foto, gambar, hasil, jejak, piksel, pilih, proses, selisih, tahanWorker, tanpaOffscreen, unduh, utama } from './gambar.bantu';
import { guard, pemilihFile } from './helpers';

const URL_ = '/tools/kompres-gambar/';
const radio = (page: Page, nama: string) => page.getByRole('radio', { name: nama, exact: true }).check({ force: true });
/** Foto buatan sebagai JPG atau WebP kualitas tinggi. */
const sebagai = async (page: Page, asal: Buffer, jenis: 'jpeg' | 'webp', q = 0.98) => Buffer.from(await page.evaluate(async ([s, t, q]) => {
  const i = new Image();
  i.src = 'data:image/png;base64,' + s;
  await i.decode();
  const c = document.createElement('canvas');
  c.width = i.width;
  c.height = i.height;
  c.getContext('2d')!.drawImage(i, 0, 0);
  return c.toDataURL('image/' + t, q as number).split(',')[1];
}, [asal.toString('base64'), jenis, q] as const), 'base64');
const bisaWebp = (page: Page) => page.evaluate(() => document.createElement('canvas').toDataURL('image/webp').startsWith('data:image/webp'));

for (const cadangan of [false, true])
  test(`mode kualitas: JPG makin kecil, resolusi tetap, metadata hilang, orientasi benar${cadangan ? ' (tanpa OffscreenCanvas)' : ''}`, async ({ page }) => {
    if (cadangan) await tanpaOffscreen(page);
    const ok = guard(page);
    await buka(page, URL_);
    const asli = await sebagai(page, await gambar(page, 'foto'), 'jpeg');
    await pilih(page, [f('Rahasia.jpg', asli), f('miring.jpg', foto({ orient: 6, gps: true }))]);
    const ukuran: number[] = [];
    for (const m of ['Tinggi', 'Seimbang', 'Kecil']) {
      await radio(page, m);
      await proses(page);
      const r = await unduh(page, 'Unduh Rahasia-kecil.jpg'), a = await piksel(page, asli), b = await piksel(page, r.isi);
      expect([b.w, b.h]).toEqual([1200, 900]);
      expect(selisih(a.d, b.d).rata, m).toBeLessThan(9);
      ukuran.push(r.isi.length);
      const i = (await unduh(page, 'Unduh miring-kecil.jpg')).isi, x = await piksel(page, i);
      expect([x.w, x.h]).toEqual([24, 40]);
      expect(i.toString('latin1')).not.toMatch(/RAHASIA/);
    }
    expect(ukuran[0]).toBeLessThan(asli.length);
    expect(ukuran[1]).toBeLessThan(ukuran[0]);
    expect(ukuran[2]).toBeLessThan(ukuran[1]);
    await expect(hasil(page)).toContainText(/lebih kecil \d+%/);
    expect(await jejak(page)).not.toMatch(/Rahasia/);
    ok();
  });

test('target ukuran: hasil tidak pernah melebihi byte yang diminta, dan mendekatinya', async ({ page }) => {
  await buka(page, URL_);
  await pilih(page, [f('foto.jpg', await sebagai(page, await gambar(page, 'foto', 1600, 1200), 'jpeg', 1))]);
  await radio(page, 'Target ukuran');
  for (const [nama, maks] of [['200 KB', 200_000], ['500 KB', 500_000]] as const) {
    await radio(page, nama);
    await proses(page);
    const { isi } = await unduh(page, 'Unduh foto-kecil.jpg'), p = await piksel(page, isi);
    expect(isi.length, nama).toBeLessThanOrEqual(maks);
    expect(isi.length, nama).toBeGreaterThan(maks * 0.85);
    expect([p.w, p.h]).toEqual([1600, 1200]);
  }
  await radio(page, 'Isi sendiri');
  const isian = page.getByLabel('Ukuran paling besar (KB)');
  for (const s of ['', '5', 'abc']) { await isian.fill(s); await expect(utama(page)).toBeDisabled(); }
  await expect(page.locator('.tb')).toContainText('Isi angka 10 sampai 25.000');
  await isian.fill('300');
  await proses(page);
  expect((await unduh(page, 'Unduh foto-kecil.jpg')).isi.length).toBeLessThanOrEqual(300_000);
});

test('target tidak tercapai: dikatakan terus terang, resolusi baru berkurang setelah pengguna memilih', async ({ page }) => {
  await buka(page, URL_);
  await pilih(page, [f('besar.jpg', await sebagai(page, await gambar(page, 'foto', 2000, 1500), 'jpeg', 1))]);
  await radio(page, 'Target ukuran');
  await radio(page, 'Isi sendiri');
  await page.getByLabel('Ukuran paling besar (KB)').fill('40');
  await proses(page);
  await expect(hasil(page)).toContainText('Belum mencapai 40 KB');
  const a = await piksel(page, (await unduh(page, 'Unduh besar-kecil.jpg')).isi);
  expect([a.w, a.h]).toEqual([2000, 1500]);
  await page.getByRole('button', { name: /^Kurangi resolusi/ }).click();
  await expect(hasil(page)).toContainText('Resolusi dikurangi atas pilihanmu');
  const { isi } = await unduh(page, 'Unduh besar-kecil.jpg'), b = await piksel(page, isi);
  expect(isi.length).toBeLessThanOrEqual(40_000);
  expect(b.w).toBeLessThan(2000);
  expect(Math.abs(b.w / b.h - 4 / 3)).toBeLessThan(0.01);
  await expect(hasil(page)).not.toContainText('Belum mencapai');
});

test('PNG transparan: tetap tembus di semua mode; menjadi JPG hanya bila pengguna memilih warna latarnya', async ({ page }) => {
  await buka(page, URL_);
  const w = 200, acak = (x: number, y: number) => Math.floor(Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1 * 40);
  await pilih(page, [f('logo.png', png({ w, h: w, tipe: 6, titik: (x, y) => (x < 100 ? [0, 0, 0, 0] : [x + acak(x, y), y, 90 + acak(y, x), 255]) }))]);
  const kiri = async (isi: Buffer) => { const p = await piksel(page, isi); return [...p.d.subarray((50 * w + 20) * 4).subarray(0, 4)]; };
  for (const m of ['Tinggi', 'Seimbang', 'Kecil']) { await radio(page, m); await proses(page); expect((await kiri((await unduh(page, 'Unduh logo-kecil.png')).isi))[3], m).toBe(0); }
  await radio(page, 'JPG');
  await expect(page.getByRole('radio', { name: 'Biarkan sebagai PNG' })).toBeChecked();
  await proses(page);
  await expect(hasil(page)).toContainText('logo-kecil.png');
  await expect(hasil(page)).toContainText('tetap PNG karena ada bagian transparan');
  await radio(page, 'Isi dengan warna');
  await page.locator('#p-latar').fill('#ff8000');
  await proses(page);
  const [r, g, b] = await kiri((await unduh(page, 'Unduh logo-kecil.jpg')).isi);
  expect(Math.abs(r - 255) + Math.abs(g - 128) + b).toBeLessThan(16);
});

test('PNG mode tinggi: piksel sama persis; mode lain memberi tahu bahwa warnanya dikurangi', async ({ page }) => {
  await buka(page, URL_);
  const asli = await gambar(page, 'foto', 400, 300);
  await pilih(page, [f('layar.png', asli)]);
  await radio(page, 'Tinggi');
  await proses(page);
  const a = await piksel(page, asli), b = await piksel(page, (await unduh(page, 'Unduh layar-kecil.png')).isi);
  expect(selisih(a.d, b.d).maks).toBe(0);
  await radio(page, 'Seimbang');
  await proses(page);
  await expect(hasil(page)).toContainText('Warnanya dikurangi menjadi 256');
  const c = (await unduh(page, 'Unduh layar-kecil.png')).isi;
  expect(c.length).toBeLessThan(asli.length / 2);
  expect(selisih(a.d, (await piksel(page, c)).d).rata).toBeLessThan(8);
});

test('hasil yang lebih besar: gambar asli dipertahankan dan diberi tahu', async ({ page }) => {
  await buka(page, URL_);
  const kecil = await sebagai(page, await gambar(page, 'foto', 600, 400), 'jpeg', 0.2);
  await radio(page, 'Tinggi');
  await proses(page, [f('sudah.jpg', kecil)]);
  await expect(hasil(page)).toContainText('gambar aslinya dipertahankan');
  const { isi } = await unduh(page, 'Unduh sudah-kecil.jpg');
  expect(isi.length).toBeLessThanOrEqual(kecil.length);
  expect(selisih((await piksel(page, kecil)).d, (await piksel(page, isi)).d).maks).toBe(0);
});

test('WebP hanya ditawarkan bila browser bisa membuatnya; hasilnya lebih kecil dan tetap WebP', async ({ page }) => {
  await buka(page, URL_);
  const bisa = await bisaWebp(page);
  await expect(page.getByRole('radio', { name: 'WebP', exact: true })).toHaveCount(bisa ? 1 : 0);
  const asal = await gambar(page, 'foto', 500, 400);
  if (!bisa) return;
  await radio(page, 'WebP');
  await proses(page, [f('a.jpg', await sebagai(page, asal, 'jpeg')), f('b.webp', await sebagai(page, asal, 'webp'))]);
  const zip = unzipSync((await unduh(page, 'Unduh Semua (ZIP)')).isi);
  expect(Object.keys(zip)).toEqual(['a-kecil.webp', 'b-kecil.webp']);
  for (const x of Object.values(zip)) expect((await piksel(page, Buffer.from(x))).w).toBe(500);
});

test('browser yang tidak bisa membuat WebP: pilihannya tidak ada, dan file WebP diberi saran', async ({ page }) => {
  await tanpaOffscreen(page);
  await buka(page, URL_);
  const webp = (await bisaWebp(page)) ? await sebagai(page, await gambar(page, 'foto', 90, 60), 'webp') : Buffer.from('UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAwA0JaQAA3AA/vuUAAA=', 'base64');
  await page.addInitScript(() => {
    const asli = HTMLCanvasElement.prototype.toBlob, url = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toBlob = function (f, t, q) { asli.call(this, f, t === 'image/webp' ? 'image/png' : t, q); };
    HTMLCanvasElement.prototype.toDataURL = function (t, q) { return url.call(this, t === 'image/webp' ? 'image/png' : t, q as number); };
  });
  await buka(page, URL_);
  await expect(page.getByRole('radio', { name: 'JPG', exact: true })).toHaveCount(1);
  await expect(page.getByRole('radio', { name: 'WebP', exact: true })).toHaveCount(0);
  await proses(page, [f('a.webp', webp)]);
  await expect(hasil(page)).toContainText('belum bisa membuat WebP. Pilih hasil JPG');
  await radio(page, 'JPG');
  await proses(page);
  await expect(hasil(page)).toContainText(/a-kecil\.(jpg|webp)/);
});

test('foto Display P3 tetap berwarna sama; gambar bergerak ditolak; satu file rusak tidak menggagalkan yang lain', async ({ page }) => {
  await buka(page, URL_);
  const p3 = foto({ icc: icc(), w: 160, h: 120, warna: (x, y) => (x < 80 ? [255, 0, y] : [0, 255, y]) });
  await pilih(page, [f('p3.jpg', p3), f('gerak.png', apng(16, 16, () => [10, 200, 10])), f('rusak.jpg', p3.subarray(0, 900))]);
  await expect(baris(page).nth(1).locator('.bad')).toContainText('bergerak');
  await expect(baris(page).nth(2).locator('.bad')).toContainText('terpotong');
  await proses(page);
  const a = await piksel(page, p3, true), b = await piksel(page, (await unduh(page, 'Unduh p3-kecil.jpg')).isi, true);
  expect(selisih(a.d, b.d).rata).toBeLessThan(6);
});

test('perbandingan sebelum dan sesudah bisa digeser dengan tetikus dan keyboard', async ({ page }) => {
  await buka(page, URL_);
  await proses(page, [f('foto.jpg', await sebagai(page, await gambar(page, 'foto', 800, 600), 'jpeg'))]);
  const geser = page.getByRole('slider', { name: /Bandingkan/ }), sesudah = page.locator('.kp-b .kp-s');
  await expect(geser).toHaveValue('50');
  const potong = () => sesudah.evaluate((e) => getComputedStyle(e).clipPath);
  const awal = await potong();
  await geser.focus();
  await page.keyboard.press('ArrowRight');
  await expect(geser).toHaveValue('51');
  expect(await potong()).not.toBe(awal);
  const k = (await geser.boundingBox())!;
  await page.mouse.move(k.x + k.width * 0.5, k.y + k.height / 2);
  await page.mouse.down();
  await page.mouse.move(k.x + k.width * 0.1, k.y + k.height / 2, { steps: 5 });
  await page.mouse.up();
  expect(+(await geser.inputValue())).toBeLessThan(20);
  for (const g of await page.locator('.kp-b img').all()) expect(await g.evaluate((e: HTMLImageElement) => [e.naturalWidth, e.naturalHeight])).toEqual([800, 600]);
  await page.getByRole('button', { name: 'Ukuran asli' }).click();
  await expect(page.getByRole('button', { name: 'Ukuran asli' })).toHaveAttribute('aria-pressed', 'true');
});

test('Batal: tidak ada hasil sebagian dan daftar tetap ada', async ({ page }) => {
  await tahanWorker(page);
  await buka(page, URL_);
  await pilih(page, [f('a.jpg', foto()), f('b.jpg', foto())]);
  await utama(page).click();
  await page.getByRole('button', { name: 'Batal' }).click();
  await expect(baris(page)).toHaveCount(2);
  await expect(hasil(page)).toHaveCount(0);
  await expect(utama(page)).toBeFocused();
});

test('dipakai tanpa tetikus, dan hasilnya lolos axe di 390 px', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await buka(page, URL_);
  await page.locator('.tb input[type=file]').focus();
  const pilihan = await pemilihFile(page, () => page.keyboard.press(browserName === 'webkit' ? 'Space' : 'Enter'));
  await pilihan.setFiles([f('a.jpg', foto()), f('b.png', png({ w: 9, h: 9, tipe: 6, titik: (x) => [x, 0, 0, x * 20] }))]);
  await expect(utama(page)).toBeEnabled();
  await radio(page, 'Target ukuran');
  await radio(page, 'JPG');
  await utama(page).focus();
  await page.keyboard.press('Enter');
  await expect(hasil(page).getByRole('heading').first()).toBeFocused();
  const { violations } = await new AxeBuilder({ page }).include('.tb').analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join()}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  for (const b of await page.locator('.tb :is(button, .tb-gaya label)').all()) expect((await b.boundingBox())!.height, (await b.textContent())!).toBeGreaterThanOrEqual(44);
});

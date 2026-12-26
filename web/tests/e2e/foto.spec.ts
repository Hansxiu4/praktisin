/* HEIC ke JPG. Contohnya dibuat tests/contoh/heic/buat.swift: empat bidang warna (merah, hijau, biru, kuning). */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { baris, buka, f, foto, gambarPng, hasil, jejak, piksel, pilih, proses, tahanWorker, tanpaOffscreen, unduh, utama } from './gambar.bantu';
import { at, guard, pemilihFile } from './helpers';

const HEIC = '/tools/heic-ke-jpg/';
const heic = (n: string) => f(`${n}.heic`, readFileSync(path.resolve(__dirname, '../contoh/heic', `${n}.heic`)));
type Warna = [number, number, number];
const M: Warna = [220, 30, 30], H: Warna = [30, 170, 60], B: Warna = [30, 60, 200], K: Warna = [235, 200, 40];
/** Warna di tengah keempat bidang: kiri atas, kanan atas, kiri bawah, kanan bawah. */
const bidang = async (page: Page, isi: Buffer) => {
  const p = await piksel(page, isi);
  return { w: p.w, h: p.h, L: [[0.3, 0.25], [0.75, 0.25], [0.3, 0.75], [0.75, 0.75]].map(([x, y]) => [...p.d.subarray((Math.floor(y * p.h) * p.w + Math.floor(x * p.w)) * 4).subarray(0, 4)]) };
};
const cocok = (L: number[][], W: Warna[], pesan: string, toleransi = 14) => {
  for (const [i, w] of W.entries()) for (let k = 0; k < 3; k++) expect(Math.abs(L[i][k] - w[k]), `${pesan}: bidang ${i} ${L[i]} seharusnya ${w}`).toBeLessThanOrEqual(toleransi);
};
/** Susunan bidang sesudah orientasi EXIF 1 sampai 8 diterapkan tepat sekali. */
const ARAH: Warna[][] = [[M, H, B, K], [H, M, K, B], [K, B, H, M], [B, K, M, H], [M, B, H, K], [B, M, K, H], [K, H, B, M], [H, K, M, B]];
const wasm = (page: Page) => {
  const L: string[] = [];
  page.on('request', (r) => { if (r.url().includes('.wasm')) L.push(r.url()); });
  return L;
};

for (const cadangan of [false, true])
  test(`HEIC ke JPG: orientasi 1 sampai 8 tepat sekali, foto berpetak, tanpa lokasi dan info HP${cadangan ? ' (tanpa OffscreenCanvas)' : ''}`, async ({ page }) => {
    if (cadangan) await tanpaOffscreen(page);
    const ok = guard(page), L = wasm(page);
    await buka(page, HEIC);
    await expect(page.locator('.tb')).toContainText('Resolusi tetap.');
    expect(L, 'pembuka tidak ikut dimuat di awal').toEqual([]);
    await proses(page, [...ARAH.map((_, i) => heic(`arah-${i + 1}`)), heic('petak')]);
    const zip = unzipSync((await unduh(page, 'Unduh Semua (ZIP)')).isi);
    for (const [i, W] of ARAH.entries()) {
      const isi = Buffer.from(zip[`arah-${i + 1}.jpg`]), r = await bidang(page, isi);
      expect([r.w, r.h], String(i + 1)).toEqual(i < 4 ? [96, 64] : [64, 96]);
      cocok(r.L, W, `arah ${i + 1}`);
      expect(isi.toString('latin1')).not.toMatch(/RAHASIA|GPS/);
    }
    const p = await bidang(page, Buffer.from(zip['petak.jpg']));
    expect([p.w, p.h]).toEqual([900, 1300]);
    cocok(p.L, ARAH[5], 'petak');
    expect(new Set(L.map((u) => new URL(u).origin)).size, 'hanya dari situs sendiri').toBeLessThanOrEqual(1);
    expect(await jejak(page)).not.toMatch(/arah|petak/);
    ok();
  });

test('HEIC: warna Display P3 tetap, 10 bit dan HDR diberi keterangan dan tidak pucat', async ({ page }) => {
  await buka(page, HEIC);
  await pilih(page, [heic('p3'), heic('sepuluh-bit'), heic('hdr')]);
  await expect(baris(page).nth(1)).toContainText('Warna 10 bit menjadi 8 bit.');
  await expect(baris(page).nth(2)).toContainText('Foto HDR');
  await expect(baris(page).nth(0).locator('.bk-n')).toHaveCount(0);
  await proses(page);
  for (const n of ['p3', 'sepuluh-bit', 'hdr']) {
    const { isi } = await unduh(page, `Unduh ${n}.jpg`), p = await piksel(page, isi, true);
    const L = [[0.3, 0.25], [0.75, 0.25], [0.3, 0.75], [0.75, 0.75]].map(([x, y]) => [...p.d.subarray((Math.floor(y * p.h) * p.w + Math.floor(x * p.w)) * 4).subarray(0, 4)]);
    if (n !== 'hdr') cocok(L, ARAH[0], n);
    // cara memadatkan HDR berbeda antara Safari dan libheif; yang dijaga: warnanya sama dan tetap pekat
    else for (const [i, w] of ARAH[0].entries()) {
      const urut = (c: number[]) => c.indexOf(Math.max(...c.slice(0, 3))), pekat = (c: number[]) => Math.max(...c.slice(0, 3)) - Math.min(...c.slice(0, 3));
      expect(urut(L[i]), `bidang ${i} ${L[i]}`).toBe(urut(w));
      expect(pekat(L[i]), `bidang ${i} ${L[i]}`).toBeGreaterThan(pekat(w) * 0.7);
    }
  }
});

test('HEIC: PNG menjaga bagian tembus, JPG mengisinya putih, dan JPG lebih kecil memang lebih kecil', async ({ page }) => {
  await buka(page, HEIC);
  const jalankan = async (pilihan: string, nama: string) => { await page.getByRole('radio', { name: pilihan, exact: true }).check({ force: true }); await proses(page); return (await unduh(page, nama)).isi; };
  await pilih(page, [heic('alfa')]);
  const kiri = async (b: Buffer) => { const p = await piksel(page, b); return [...p.d.subarray((32 * p.w + 6) * 4).subarray(0, 4)]; };
  expect((await kiri(await jalankan('PNG', 'Unduh alfa.png')))[3]).toBeLessThan(10);
  const besar = await jalankan('JPG kualitas tertinggi', 'Unduh alfa.jpg');
  for (const v of await kiri(besar)) expect(v).toBeGreaterThan(245);
  expect((await jalankan('JPG lebih kecil', 'Unduh alfa.jpg')).length).toBeLessThan(besar.length);
});

test('HEIC: file terpotong, video Live Photo, dan JPG ditolak dengan pesan; yang lain tetap jadi', async ({ page }) => {
  await buka(page, HEIC);
  const b = heic('arah-1').buffer;
  await pilih(page, [
    heic('arah-6'), f('putus.heic', b.subarray(0, b.length - 60)), f('IMG_1.MOV', Buffer.from('\0\0\0\x14ftypqt  \0\0\0\0qt  ', 'latin1')), f('biasa.heic', foto()), f('kamera.nef', Buffer.from('FUJIFILMCCD-RAW 0201')),
  ]);
  for (const [i, m] of [[1, 'terpotong'], [2, 'Live Photo'], [3, 'sudah berformat JPG'], [4, 'RAW']] as const) await expect(baris(page).nth(i).locator('.bad')).toContainText(m);
  await proses(page);
  expect((await unduh(page, 'Unduh arah-6.jpg')).isi.length).toBeGreaterThan(300);
});

test('HEIC: pembuka bawaan browser dipakai bila cocok, orientasinya tidak berlipat; bila ukurannya salah, libheif mengambil alih', async ({ page }) => {
  await tanpaOffscreen(page); // proses berjalan di halaman, sehingga pembuka bawaan bisa ditiru
  await page.addInitScript(() => {
    const asli = window.createImageBitmap.bind(window), w = window as unknown as { __sisi: [number, number] };
    w.__sisi = [96, 64];
    window.createImageBitmap = (async (b: Blob, ...a: []) => {
      if (b.type !== 'image/heic') return asli(b, ...a);
      const k = document.createElement('canvas'), g = k.getContext('2d')!;
      [k.width, k.height] = w.__sisi;
      for (const [i, c] of ['#dc1e1e', '#1eaa3c', '#1e3cc8', '#ebc828'].entries()) { g.fillStyle = c; g.fillRect(i % 2 * k.width / 2, (i >> 1) * k.height / 2, k.width / 2, k.height / 2); }
      return asli(k);
    }) as typeof window.createImageBitmap;
  });
  const L = wasm(page);
  await buka(page, HEIC);
  await proses(page, [heic('arah-6')]);
  const r = await bidang(page, (await unduh(page, 'Unduh arah-6.jpg')).isi);
  expect([r.w, r.h]).toEqual([64, 96]);
  cocok(r.L, ARAH[5], 'bawaan');
  expect(L).toEqual([]);
  await page.evaluate(() => { (window as unknown as { __sisi: number[] }).__sisi = [48, 32]; });
  await page.getByRole('radio', { name: 'PNG' }).check({ force: true });
  await proses(page);
  const s = await bidang(page, (await unduh(page, 'Unduh arah-6.png')).isi);
  expect([s.w, s.h]).toEqual([64, 96]);
  cocok(s.L, ARAH[5], 'cadangan');
  expect(L).toHaveLength(1);
});

test('HEIC: pembuka gagal dimuat memberi pesan, daftar tetap ada, dan bisa dicoba lagi', async ({ page }) => {
  await tanpaOffscreen(page);
  await page.addInitScript(() => { // browser yang tidak mengenal HEIC, juga di WebKit
    const asli = window.createImageBitmap.bind(window);
    window.createImageBitmap = ((b: Blob, ...a: []) => (b.type === 'image/heic' ? Promise.reject(new Error('tidak dikenal')) : asli(b, ...a))) as typeof window.createImageBitmap;
  });
  let putus = true;
  await page.route('**/*.wasm', (r) => (putus ? r.abort() : r.continue()));
  await buka(page, HEIC);
  await proses(page, [heic('arah-1')]);
  await expect(hasil(page)).toContainText('Pembuka HEIC gagal dimuat');
  await expect(baris(page)).toHaveCount(1);
  putus = false;
  await proses(page);
  await expect(hasil(page)).toContainText('arah-1.jpg');
});

test('HEIC: Batal menghentikan proses dan daftar tetap ada', async ({ page }) => {
  await tahanWorker(page);
  await buka(page, HEIC);
  await pilih(page, [heic('arah-1'), heic('arah-6')]);
  await utama(page).click();
  await page.getByRole('button', { name: 'Batal' }).click();
  await expect(page.locator('#toasts')).toContainText('Dibatalkan');
  await expect(baris(page)).toHaveCount(2);
  await expect(utama(page)).toBeFocused();
});

for (const url of ['/tools/png-ke-jpg/', '/tools/jpg-ke-png/', '/tools/gambar-ke-pdf/', '/tools/gabung-pdf/'])
  test(`foto HEIC di ${url}: tombol pindah membawa filenya lewat memori`, async ({ page }) => {
    const ok = guard(page);
    await buka(page, url);
    await page.locator('.tb input[type=file]').first().setInputFiles([heic('arah-6'), f('layar.png', gambarPng())]);
    await expect(page.locator('.tb')).toContainText('Foto HEIC perlu diubah dulu');
    await page.getByRole('button', { name: 'Buka di HEIC ke JPG' }).click();
    await expect(page).toHaveURL(at(HEIC));
    await expect(baris(page)).toHaveCount(1);
    await proses(page);
    await expect(hasil(page)).toContainText('arah-6.jpg');
    expect(await jejak(page)).not.toMatch(/arah-6/);
    ok();
  });

test('HEIC: dipakai tanpa tetikus, dan hasilnya lolos axe', async ({ page, browserName }) => {
  await buka(page, HEIC);
  await page.locator('.tb input[type=file]').focus();
  const pilihan = await pemilihFile(page, () => page.keyboard.press(browserName === 'webkit' ? 'Space' : 'Enter'));
  await pilihan.setFiles([heic('arah-1'), heic('arah-6')]);
  await expect(utama(page)).toBeEnabled();
  await utama(page).focus();
  await page.keyboard.press('Enter');
  await expect(hasil(page).getByRole('heading')).toBeFocused();
  const { violations } = await new AxeBuilder({ page }).include('.tb').analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join()}`)).toEqual([]);
});

/* Ubah Ukuran Gambar dan Pas Foto, beserta sambungannya ke formulir CV dan pencarian di /tools/. */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { PDFDocument, PDFName, PDFRawStream } from '@cantoo/pdf-lib';
import { unzipSync } from 'fflate';
import { apng, icc, jpg, png, sudut } from '../contoh/gambar';
import { jpegInfo } from '../../src/lib/export/bytes';
import { baris, buka, f, foto, gambarPng, hasil, jejak, piksel, pilih, proses, selisih, tahanWorker, tanpaOffscreen, unduh, utama, warna, W, H } from './gambar.bantu';
import { at, guard, openEditor, pemilihFile, savedDrafts } from './helpers';

const UKUR = '/tools/ubah-ukuran-gambar/', PAS = '/tools/pas-foto/';
const radio = (page: Page, nama: string) => page.getByRole('radio', { name: nama, exact: true }).check({ force: true });
const siapEditor = (page: Page) => expect(page.locator('.pt-k')).toBeVisible();
/** Warna rata-rata di sekitar titik (pecahan dari lebar dan tinggi). */
const titik = (p: { w: number; h: number; d: Buffer }, x: number, y: number) => { const i = (Math.floor(y * p.h) * p.w + Math.floor(x * p.w)) * 4; return [...p.d.subarray(i, i + 3)]; };
const mirip = (a: number[], b: number[], maks = 30) => expect(Math.max(...a.map((v, i) => Math.abs(v - b[i]))), `${a} dan ${b}`).toBeLessThanOrEqual(maks);
const MERAH = [220, 30, 30], HIJAU = [30, 170, 60], BIRU = [30, 60, 200], KUNING = [235, 200, 40];
/** Foto potret tiruan yang cukup besar untuk pas foto. */
const potret = (w = 600, h = 800) => f('potret.png', png({ w, h, titik: sudut(w, h) }));

/* ---------- Ubah Ukuran Gambar ---------- */

for (const cadangan of [false, true])
  test(`ubah ukuran banyak gambar: format tetap, rasio terjaga, metadata hilang, orientasi benar${cadangan ? ' (tanpa OffscreenCanvas)' : ''}`, async ({ page }) => {
    if (cadangan) await tanpaOffscreen(page);
    const ok = guard(page);
    await buka(page, UKUR);
    await pilih(page, [f('Rahasia.png', gambarPng(400, 300)), f('miring.jpg', foto({ orient: 6, gps: true }))]);
    await expect(page.locator('.pt')).toHaveCount(0);
    await page.getByLabel('Lebar (px)').fill('200');
    await expect(page.locator('.wa-g')).toContainText('Untuk 1 gambar'); // foto miring 24 px menjadi 200 px
    await proses(page);
    const a = await unduh(page, 'Unduh Rahasia-200x150.png'), p = await piksel(page, a.isi);
    expect([p.w, p.h]).toEqual([200, 150]);
    mirip(titik(p, 0.2, 0.2), MERAH, 2); mirip(titik(p, 0.8, 0.8), KUNING, 2);
    const b = await unduh(page, 'Unduh miring-200x333.jpg'), q = await piksel(page, b.isi);
    expect([q.w, q.h]).toEqual([200, 333]);
    mirip(titik(q, 0.2, 0.2), BIRU); mirip(titik(q, 0.8, 0.2), MERAH);
    expect(b.isi.toString('latin1')).not.toMatch(/RAHASIA/);
    await expect(hasil(page)).toContainText('detailnya tidak bertambah');
    const [z] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Unduh Semua (ZIP)' }).click()]);
    const { readFileSync } = await import('node:fs');
    expect(Object.keys(unzipSync(readFileSync(await z.path())))).toEqual(['Rahasia-200x150.png', 'miring-200x333.jpg']);
    expect(await jejak(page)).not.toMatch(/Rahasia/);
    ok();
  });

test('ketikan tidak hilang bila tampilan diperbarui tepat saat pengguna mengetik', async ({ page }) => {
  const ok = guard(page);
  await buka(page, UKUR);
  await pilih(page, [f('a.png', gambarPng(400, 300)), f('b.png', gambarPng(400, 300)), f('c.png', gambarPng(400, 300))]);
  await expect(page.getByText('3 gambar akan diubah.')).toBeVisible();
  // di Safari pembaruan ini datang sendiri (file selesai diperiksa); di sini dipicu di antara ketikan dan penangannya
  await page.evaluate(() => addEventListener('input', () => document.querySelector<HTMLButtonElement>('[aria-label="Hapus c.png"]')!.click(), { capture: true, once: true }));
  await page.getByLabel('Lebar (px)').fill('200');
  await expect(page.getByText('2 gambar akan diubah.')).toBeVisible();
  await expect(page.getByLabel('Lebar (px)')).toHaveValue('200');
  await proses(page);
  await unduh(page, 'Unduh a-200x150.png');
  ok();
});

test('persen, tanpa kunci rasio, dan isian salah', async ({ page }) => {
  await buka(page, UKUR);
  await pilih(page, [f('a.png', gambarPng(400, 300))]);
  await siapEditor(page);
  await expect(utama(page)).toBeDisabled(); // belum ada yang diubah
  await page.getByLabel('Lebar (px)').fill('100');
  await expect(page.getByLabel('Tinggi (px)')).toHaveValue('75');
  await page.getByLabel('Tinggi (px)').fill('30');
  await expect(page.getByLabel('Lebar (px)')).toHaveValue('40');
  await page.getByRole('checkbox', { name: 'Kunci rasio' }).uncheck();
  await expect(page.getByLabel('Lebar (px)')).toHaveValue('40');
  await page.getByLabel('Lebar (px)').fill('90');
  await expect(page.locator('#u-hasil')).toContainText('90 x 30 px');
  for (const s of ['0', 'abc', '1,5', '99999']) { await page.getByLabel('Lebar (px)').fill(s); await expect(utama(page), s).toBeDisabled(); await expect(page.locator('#u-info')).toHaveClass('bad'); }
  await radio(page, 'Persen');
  await radio(page, '25%');
  await expect(page.locator('#u-hasil')).toContainText('100 x 75 px');
  await radio(page, 'Isi sendiri');
  await expect(utama(page)).toBeDisabled();
  await page.getByLabel('Persen', { exact: true }).last().fill('200');
  await expect(page.locator('.wa-g')).toContainText('melebihi aslinya');
  await proses(page);
  const p = await piksel(page, (await unduh(page, 'Unduh a-800x600.png')).isi);
  expect([p.w, p.h]).toEqual([800, 600]);
});

test('putar dan potong tanpa mengubah ukuran: setiap piksel PNG sama persis', async ({ page }) => {
  await buka(page, UKUR);
  const w = 60, h = 40, t = (x: number, y: number) => [x * 4, y * 6, (x * y) % 256];
  await pilih(page, [f('a.png', png({ w, h, titik: t }))]);
  await siapEditor(page);
  await page.getByRole('button', { name: 'Putar kanan' }).click();
  await proses(page);
  const p = await piksel(page, (await unduh(page, 'Unduh a-40x60.png')).isi);
  for (const [x, y] of [[0, 0], [59, 0], [0, 39], [59, 39], [17, 23]]) expect([...p.d.subarray(((x * 40) + (39 - y)) * 4).subarray(0, 3)]).toEqual(t(x, y)); // (x, y) menjadi (39 - y, x)
  await page.getByRole('button', { name: 'Atur ulang' }).click();
  await radio(page, '1:1');
  await proses(page);
  const q = await piksel(page, (await unduh(page, 'Unduh a-40x40.png')).isi);
  expect([...q.d.subarray(0, 3)]).toEqual(t(10, 0));
  expect([...q.d.subarray((39 * 40 + 39) * 4).subarray(0, 3)]).toEqual(t(49, 39));
});

test('potongan bisa digeser dan ditarik dengan tetikus dan keyboard; yang terlihat sama dengan hasilnya', async ({ page }) => {
  await buka(page, UKUR);
  await pilih(page, [f('a.png', gambarPng(400, 300))]);
  await siapEditor(page);
  const K = page.locator('.pt-b'), sudutNb = page.getByRole('button', { name: /sudut kanan bawah/ });
  await K.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  const r = (await K.boundingBox())!, s = (await sudutNb.boundingBox())!;
  await page.mouse.move(s.x + 22, s.y + 22);
  await page.mouse.down();
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator('#u-hasil')).toContainText(/(199|200|201) x (149|150|151) px/);
  const geser = page.getByRole('button', { name: /^Geser potongan/ });
  await geser.focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press('Shift+ArrowRight');
  await expect.poll(() => page.locator('.pt-k').evaluate((e: HTMLElement) => parseFloat(e.style.left) + parseFloat(e.style.width))).toBeCloseTo(100, 5);
  await sudutNb.focus();
  await page.keyboard.press('Shift+ArrowUp');
  await expect(page.locator('#u-hasil')).toContainText(/ x (119|120|121) px/);
  await proses(page);
  const [, w, h] = /(\d+) x (\d+) px/.exec((await page.locator('#u-hasil').textContent())!)!, p = await piksel(page, (await unduh(page, /^Unduh a-/)).isi);
  expect([p.w, p.h]).toEqual([+w, +h]);
  for (const [x, y] of [[0.05, 0.05], [0.95, 0.95]]) mirip(titik(p, x, y), HIJAU, 2); // seluruhnya di bidang kanan atas
});

test('meluruskan: tidak ada sudut kosong, dan warnanya tetap di tempatnya', async ({ page }) => {
  await buka(page, UKUR);
  await pilih(page, [f('a.png', gambarPng(400, 300))]);
  await siapEditor(page);
  await page.getByRole('slider', { name: /Luruskan/ }).fill('10');
  await proses(page);
  const p = await piksel(page, (await unduh(page, /^Unduh a-/)).isi);
  expect(p.w).toBeLessThan(400);
  expect(p.d.filter((_, i) => i % 4 === 3).every((a) => a === 255)).toBe(true);
  mirip(titik(p, 0, 0), MERAH, 2); mirip(titik(p, 0.999, 0), HIJAU, 2); mirip(titik(p, 0, 0.999), BIRU, 2); mirip(titik(p, 0.999, 0.999), KUNING, 2);
});

test('masukan bermasalah: rusak, bergerak, palsu, terlalu besar; yang lain tetap diproses, dan warna P3 terjaga', async ({ page }) => {
  await buka(page, UKUR);
  const p3 = foto({ icc: icc(), w: 160, h: 120, warna: (x, y) => (x < 80 ? [255, 0, y] : [0, 255, y]) });
  await pilih(page, [f('p3.jpg', p3), f('gerak.png', apng(16, 16, () => [10, 200, 10])), f('rusak.jpg', p3.subarray(0, 900)), f('palsu.png', Buffer.from('bukan gambar')), f('kosong.jpg', Buffer.alloc(0))]);
  for (const [i, t] of [[1, 'bergerak'], [2, 'terpotong'], [3, ''], [4, '']] as const) await expect(baris(page).nth(i).locator('.bad')).toContainText(t);
  await page.getByLabel('Lebar (px)').fill('80');
  await proses(page);
  const a = await piksel(page, p3, true), b = await piksel(page, (await unduh(page, 'Unduh p3-80x60.jpg')).isi, true);
  mirip(titik(b, 0.2, 0.5), titik(a, 0.2, 0.5), 8); mirip(titik(b, 0.8, 0.5), titik(a, 0.8, 0.5), 8);
  await page.getByLabel('Lebar (px)').fill('9000');
  await expect(page.locator('.bk-e')).toContainText('50 MP');
  await expect(utama(page)).toBeDisabled();
});

/* ---------- Pas Foto ---------- */

for (const cadangan of [false, true])
  test(`satu pas foto: ukuran piksel dan dpi tepat, tanpa garis bantu${cadangan ? ' (tanpa OffscreenCanvas)' : ''}`, async ({ page }) => {
    if (cadangan) await tanpaOffscreen(page);
    const ok = guard(page);
    await buka(page, PAS);
    await pilih(page, [potret()]);
    await siapEditor(page);
    await expect(page.locator('[data-bantu]')).toBeVisible();
    await expect(page.locator('.wa-g')).toHaveCount(0);
    for (const [nama, w, h] of [['2 x 3 cm', 236, 354], ['3 x 4 cm', 354, 472], ['4 x 6 cm', 472, 709]] as const) {
      await radio(page, nama);
      await proses(page);
      const { nama: file, isi } = await unduh(page, /^Unduh pas-foto/), p = await piksel(page, isi);
      expect(file).toBe(`pas-foto-${nama.replace(' cm', '').replace(' x ', 'x')}.jpg`);
      expect(jpegInfo(isi)).toMatchObject({ w, h, dpi: 300 });
      // garis bantu berada di tengah dan di sekitar oval: warnanya harus tetap warna bidangnya
      for (const [x, y, c] of [[0.1, 0.1, MERAH], [0.9, 0.1, HIJAU], [0.1, 0.9, BIRU], [0.9, 0.9, KUNING], [0.27, 0.42, MERAH], [0.45, 0.17, MERAH]] as const) mirip(titik(p, x, y), [...c], 6);
    }
    ok();
  });

test('ukuran sendiri dan peringatan resolusi', async ({ page }) => {
  await buka(page, PAS);
  await pilih(page, [potret(300, 400)]);
  await siapEditor(page);
  await expect(page.locator('.wa-g')).toContainText('sekitar 254 dpi');
  await radio(page, 'Ukuran sendiri');
  for (const s of ['', '0', '25', 'x']) { await page.getByLabel('Lebar (cm)').fill(s); await expect(utama(page), s).toBeDisabled(); }
  await page.getByLabel('Lebar (cm)').fill('2,5');
  await page.getByLabel('Tinggi (cm)').fill('2.5');
  await proses(page);
  const { nama, isi } = await unduh(page, /^Unduh pas-foto/);
  expect(nama).toBe('pas-foto-2,5x2,5.jpg');
  expect(jpegInfo(isi)).toMatchObject({ w: 295, h: 295 });
});

test('lembar cetak campur ukuran: PDF berukuran tepat, JPG 300 dpi, garis potong, dan jumlah yang tidak muat ditolak', async ({ page }) => {
  const ok = guard(page);
  await buka(page, PAS);
  await pilih(page, [potret(900, 1200)]);
  await siapEditor(page);
  await radio(page, 'Lembar cetak');
  await expect(page.locator('#f-muat')).toContainText('8 foto');
  await page.getByLabel('4 x 6 cm', { exact: true }).fill('9');
  await expect(page.locator('#f-muat')).toContainText('tidak muat');
  await expect(utama(page)).toBeDisabled();
  for (const s of ['x', '-1', '999']) { await page.getByLabel('4 x 6 cm', { exact: true }).fill(s); await expect(page.locator('#f-muat')).toContainText('0 sampai 150'); }
  await page.getByLabel('4 x 6 cm', { exact: true }).fill('0');
  await page.getByLabel('2 x 3 cm', { exact: true }).fill('0');
  await page.getByRole('button', { name: 'Isi penuh dengan 3 x 4 cm' }).click();
  await expect(page.getByLabel('3 x 4 cm', { exact: true })).toHaveValue('9');
  await proses(page);
  const j = await unduh(page, 'Unduh pas-foto-4R.jpg'), p = await piksel(page, j.isi);
  expect(jpegInfo(j.isi)).toMatchObject({ w: 1200, h: 1800, dpi: 300 });
  mirip(titik(p, 0.002, 0.002), [255, 255, 255], 3);
  // baris tengah: 9 foto dalam 3 kolom, masing-masing diapit garis potong abu-abu
  let garis = 0;
  for (let x = 1, abu = false; x < 1200; x++) { const [r, g, b] = titik(p, (x + 0.5) / 1200, 0.45), a = Math.abs(r - 138) < 45 && Math.abs(g - 148) < 45 && Math.abs(b - 163) < 45; if (a && !abu) garis++; abu = a; }
  expect(garis).toBe(6);
  const d = await PDFDocument.load((await unduh(page, 'Unduh pas-foto-4R.pdf')).isi);
  expect(d.getPageCount()).toBe(1);
  const { width, height } = d.getPage(0).getSize();
  expect([width, height].map((v) => Math.round(v * 2.54 / 72 * 100) / 100)).toEqual([10.16, 15.24]);
  const gambar = d.context.enumerateIndirectObjects().filter(([, o]) => o instanceof PDFRawStream && o.dict.get(PDFName.of('Subtype')) === PDFName.of('Image'));
  expect(gambar).toHaveLength(1); // satu gambar dipakai sembilan kali
  await radio(page, 'A4');
  await page.getByLabel('2 x 3 cm', { exact: true }).fill('5');
  await page.getByLabel('4 x 6 cm', { exact: true }).fill('2');
  await proses(page);
  await expect(hasil(page)).toContainText('A4, 16 foto');
  expect(jpegInfo((await unduh(page, 'Unduh pas-foto-A4.jpg')).isi)).toMatchObject({ w: 2480, h: 3508 });
  ok();
});

test('Pakai di CV: foto terisi di formulir lewat memori, bisa diurungkan, dan tidak tersimpan diam-diam', async ({ page }) => {
  const ok = guard(page);
  await buka(page, PAS);
  await proses(page, [potret()]);
  await page.getByRole('button', { name: 'Pakai di CV' }).click();
  await expect(page).toHaveURL(at('/buat/cv/'));
  const gbr = page.locator('[data-f=photo] .pv img');
  await expect(gbr).toBeVisible();
  const p = await piksel(page, Buffer.from((await gbr.getAttribute('src'))!.split(',')[1], 'base64'));
  expect([p.w, p.h]).toEqual([480, 640]);
  mirip(titik(p, 0.1, 0.1), MERAH, 8); mirip(titik(p, 0.9, 0.9), KUNING, 8);
  expect(await savedDrafts(page)).toEqual([]);
  await page.locator('#toasts').getByRole('button', { name: 'Urungkan' }).click();
  await expect(gbr).toHaveCount(0);
  await openEditor(page, 'cv'); // sekali ambil
  await expect(page.locator('[data-f=photo]')).toBeVisible();
  await expect(gbr).toHaveCount(0);
  ok();
});

test('foto baru menggantikan yang lama, HEIC diarahkan ke toolnya, dan file rusak ditolak', async ({ page }) => {
  await buka(page, PAS);
  await pilih(page, [potret()]);
  await siapEditor(page);
  await pilih(page, [f('kedua.jpg', foto())]);
  await expect(baris(page)).toHaveCount(1);
  await expect(baris(page)).toContainText('kedua.jpg');
  await pilih(page, [f('rusak.jpg', foto().subarray(0, 600))]);
  await expect(baris(page).locator('.bad')).toContainText('terpotong');
  await expect(utama(page)).toBeDisabled();
  await pilih(page, [f('a.heic', Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypheic\0\0\0\0mif1heic'), Buffer.alloc(40)]))]);
  await expect(page.getByRole('button', { name: /Buka di HEIC ke JPG/ })).toBeVisible();
});

/* ---------- keduanya ---------- */

for (const [url, siap] of [[UKUR, async (page: Page) => { await radio(page, '1:1'); }], [PAS, async (page: Page) => { await radio(page, 'Lembar cetak'); }]] as const) {
  test(`${url} Batal: tidak ada hasil sebagian, dan filenya tetap ada`, async ({ page }) => {
    await tahanWorker(page);
    await buka(page, url);
    await pilih(page, [potret()]);
    await siapEditor(page);
    await siap(page);
    await utama(page).click();
    await page.getByRole('button', { name: 'Batal' }).click();
    await expect(baris(page)).toHaveCount(1);
    await expect(hasil(page)).toHaveCount(0);
    await expect(utama(page)).toBeFocused();
  });

  for (const w of [360, 1440])
    test(`${url} dipakai tanpa tetikus, lolos axe, dan rapi di ${w} px`, async ({ page, browserName }) => {
      await page.setViewportSize({ width: w, height: 844 });
      await buka(page, url);
      await page.locator('.tb input[type=file]').focus();
      const p = await pemilihFile(page, () => page.keyboard.press(browserName === 'webkit' ? 'Space' : 'Enter'));
      await p.setFiles([potret()]);
      await siapEditor(page);
      await siap(page);
      await page.getByRole('button', { name: /sudut kiri atas/ }).focus();
      await page.keyboard.press('Shift+ArrowRight');
      const letak = () => utama(page).evaluate((e) => Math.round(e.getBoundingClientRect().top + scrollY)), awal = await letak();
      await page.keyboard.press('ArrowRight');
      expect(await letak()).toBe(awal);
      await utama(page).focus();
      await page.keyboard.press('Enter');
      await expect(hasil(page).getByRole('heading').first()).toBeFocused();
      const { violations } = await new AxeBuilder({ page }).include('.tb').analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join()}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      for (const b of await page.locator('.tb :is(button, .tb-gaya label, input.inp)').all()) if (await b.isVisible()) expect((await b.boundingBox())!.height, (await b.textContent()) || '').toBeGreaterThanOrEqual(43.9);
    });
}

test('foto miring dari kamera tampil tegak di editor dan di hasil', async ({ page }) => {
  await buka(page, PAS);
  await pilih(page, [f('miring.jpg', jpg({ w: 320, h: 240, warna: sudut(320, 240), orient: 6 }))]);
  await siapEditor(page);
  await expect(baris(page)).toContainText('240 x 320 px');
  await proses(page);
  const p = await piksel(page, (await unduh(page, /^Unduh pas-foto/)).isi);
  mirip(titik(p, 0.1, 0.1), BIRU, 8); mirip(titik(p, 0.9, 0.1), MERAH, 8);
});

test('PNG tanpa perubahan ukuran tidak disimpan ulang, dan foto kecil tidak dianggap galat', async ({ page }) => {
  await buka(page, UKUR);
  await pilih(page, [f('a.png', gambarPng()), f('b.jpg', foto({ w: 80, h: 48, warna }))]);
  await page.getByLabel('Lebar (px)').fill(String(W));
  await proses(page);
  await expect(hasil(page)).toContainText('tidak disimpan ulang');
  const a = await piksel(page, gambarPng()), b = await piksel(page, (await unduh(page, `Unduh a-${W}x${H}.png`)).isi);
  expect(selisih(a.d, b.d).maks).toBe(0);
});

/* ---------- /tools/ ---------- */

test('/tools/: cari dan saring kelompok; semua kartu ada di HTML awal', async ({ page, request }) => {
  const ok = guard(page), html = await (await request.get(at('/tools/'))).text();
  await page.goto(at('/tools/'));
  const kartu = page.locator('#tgrid .dc'), semua = await kartu.count();
  expect((html.match(/class="dc tlc/g) || []).length).toBe(semua);
  await page.getByLabel('Cari tool').fill('resize');
  await expect(kartu.locator('h3')).toHaveText(['Ubah Ukuran Gambar']);
  await expect(page.locator('#v-tools [role=status]')).toHaveText('1 tool untuk “resize”');
  await page.getByLabel('Cari tool').fill('tidakada');
  await expect(page.locator('#tgrid')).toContainText('belum tersedia');
  await page.getByRole('button', { name: 'Lihat Semua Tool' }).click();
  await expect(kartu).toHaveCount(semua);
  await expect(page.getByLabel('Cari tool')).toBeFocused();
  const pdf = page.getByRole('button', { name: 'PDF', exact: true });
  await pdf.click();
  await expect(pdf).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#tgrid h2')).toHaveText(['PDF']);
  ok();
});

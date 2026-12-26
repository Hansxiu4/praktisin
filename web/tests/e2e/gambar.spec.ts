/* PNG ke JPG, JPG ke PNG, dan Gambar ke PDF. Semua gambar dibuat oleh tests/contoh/gambar.ts atau canvas di halaman uji. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import AxeBuilder from '@axe-core/playwright';
import { PDFDict, PDFDocument, PDFName, PDFNumber, type PDFRawStream } from '@cantoo/pdf-lib';
import { expect, test, type Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { apng, chunk, icc, jpg, png, sudut, webpExif, type OpsiJpg } from '../contoh/gambar';
import { at, guard } from './helpers';

const req = createRequire(__filename);
const PDFJS = readFileSync(req.resolve('pdfjs-dist/build/pdf.min.mjs'), 'utf8');
const PDFJS_WORKER = readFileSync(req.resolve('pdfjs-dist/build/pdf.worker.min.mjs'), 'utf8');
const JPG = '/tools/png-ke-jpg/', PNG = '/tools/jpg-ke-png/', PDF = '/tools/gambar-ke-pdf/';
const SEMUA = [JPG, PNG, PDF];

type F = { name: string; mimeType: string; buffer: Buffer };
const f = (name: string, buffer: Buffer): F => ({ name, buffer, mimeType: name.endsWith('.png') ? 'image/png' : 'image/jpeg' });
const W = 40, H = 24, warna = sudut(W, H);
const foto = (o: Partial<OpsiJpg> = {}) => jpg({ w: W, h: H, warna, ...o });
const gambarPng = (w = W, h = H) => png({ w, h, titik: sudut(w, h) });

const buka = async (page: Page, url: string) => { await page.goto(at(url)); await page.waitForLoadState('networkidle'); };
const pilih = (page: Page, L: F[]) => page.locator('.tb input[type=file]').setInputFiles(L);
const baris = (page: Page) => page.locator('.bk-h + .bk-l > li');
const hasil = (page: Page) => page.locator('.bk-r');
const utama = (page: Page) => page.locator('.tb > .tb-act .btn.pri');
/** Pilih file, tunggu pemeriksaan selesai, jalankan, dan tunggu panel hasil. */
const proses = async (page: Page, L?: F[]) => {
  if (L) await pilih(page, L);
  await expect(utama(page)).toBeEnabled();
  await utama(page).click();
  await expect(hasil(page)).toBeVisible();
};
const unduh = async (page: Page, nama: string | RegExp) => {
  const [d] = await Promise.all([page.waitForEvent('download'), hasil(page).getByRole('button', { name: nama }).click()]);
  return { nama: d.suggestedFilename(), isi: readFileSync(await d.path()) };
};

/** Piksel RGBA seperti yang ditampilkan browser. */
const piksel = async (page: Page, b: Buffer, p3 = false) => {
  const r = await page.evaluate(async ([s, ruang]) => {
    const img = new Image();
    img.src = 'data:;base64,' + s;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const g = c.getContext('2d', { willReadFrequently: true, colorSpace: ruang as PredefinedColorSpace })!;
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height, { colorSpace: ruang as PredefinedColorSpace }).data;
    let t = '';
    for (let i = 0; i < d.length; i += 32768) t += String.fromCharCode(...d.subarray(i, i + 32768));
    return { w: c.width, h: c.height, d: btoa(t) };
  }, [b.toString('base64'), p3 ? 'display-p3' : 'srgb'] as const);
  return { w: r.w, h: r.h, d: Buffer.from(r.d, 'base64') };
};
const selisih = (a: Buffer, b: Buffer) => {
  expect(a.length).toBe(b.length);
  let maks = 0, jumlah = 0;
  for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); jumlah += d; if (d > maks) maks = d; }
  return { maks, rata: jumlah / (a.length * 0.75) };
};
/** PNG dari gambar yang digambar di canvas halaman uji. */
const gambar = async (page: Page, apa: 'foto' | 'teks' | 'garis', w = 1200, h = 900) => Buffer.from(await page.evaluate(async ([apa, w, h]) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, w, h);
  if (apa === 'foto') {
    const d = g.createImageData(w, h);
    let s = 7;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
      s = s * 1103515245 + 12345 & 0x7fffffff;
      const n = (s >> 16) % 13 - 6, v = 40 * Math.sin(x / 23) * Math.cos(y / 31);
      d.data.set([60 + 150 * x / w + v + n, 90 + 100 * y / h - v + n, 170 - 90 * x / w + v / 2 + n, 255], i);
    }
    g.putImageData(d, 0, 0);
  } else if (apa === 'teks') {
    g.fillStyle = '#111';
    g.font = '11px sans-serif';
    for (let y = 14; y < h; y += 15) g.fillText('Total tagihan Rp1.250.000 jatuh tempo 30 hari sejak tanggal invoice diterima. '.repeat(3), 6, y);
  } else {
    g.strokeStyle = '#f00';
    for (let i = 5; i < w; i += 17) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 60, h); g.stroke(); g.strokeRect(i + 0.5, i % h + 0.5, 40, 25); }
  }
  const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/png'));
  let t = '';
  const u = new Uint8Array(await b!.arrayBuffer());
  for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768));
  return btoa(t);
}, [apa, w, h] as const), 'base64');

const jejak = (page: Page) => page.evaluate(async () => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie, history.state, location.href, (await indexedDB.databases()).map((d) => d.name)]));
const tanpaOffscreen = (page: Page) => page.addInitScript(() => { delete (window as { OffscreenCanvas?: unknown }).OffscreenCanvas; });

/* ---------- PNG ke JPG ---------- */

test('PNG ke JPG: resolusi sama, nama baru, ukuran sebelum dan sesudah, tanpa jejak dan tanpa pengiriman', async ({ page }) => {
  const ok = guard(page);
  await buka(page, JPG);
  await expect(page.locator('.tb')).toContainText('Resolusi tetap.');
  await expect(utama(page)).toBeDisabled();
  await pilih(page, [f('Rahasia Liburan.png', gambarPng(300, 200))]);
  await expect(baris(page)).toContainText('300 x 200 px');
  await expect(page.locator('#k-latar')).toHaveCount(0);
  await proses(page);
  await expect(hasil(page).getByRole('heading')).toBeFocused();
  await expect(hasil(page).locator('.bk-l')).toContainText(/\d+ KB menjadi \d+ KB, 300 x 200 px/);
  const r = await unduh(page, 'Unduh Rahasia Liburan.jpg');
  expect(r.nama).toBe('Rahasia Liburan.jpg');
  expect(r.isi.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
  const p = await piksel(page, r.isi);
  expect([p.w, p.h]).toEqual([300, 200]);
  expect(await jejak(page)).not.toMatch(/Rahasia|praktisin\./);
  ok();
});

test('PNG ke JPG: selisih warna pada foto, teks kecil, dan garis merah; pilihan kedua lebih kecil', async ({ page }) => {
  await buka(page, JPG);
  const L = [];
  for (const apa of ['foto', 'teks', 'garis'] as const) L.push(f(`${apa}.png`, await gambar(page, apa)));
  await proses(page, L);
  const ukuran: number[] = [];
  for (const [i, [rata, maks]] of ([[1, 8], [0.5, 12], [1, 20]] as const).entries()) {
    const nama = L[i].name.replace('png', 'jpg'), { isi } = await unduh(page, `Unduh ${nama}`);
    const a = await piksel(page, L[i].buffer), b = await piksel(page, isi), s = selisih(a.d, b.d);
    console.log(`selisih PNG ke JPG ${nama}: rata-rata ${s.rata.toFixed(3)}, terbesar ${s.maks} dari 255, ${L[i].buffer.length} menjadi ${isi.length} byte`);
    expect([b.w, b.h]).toEqual([a.w, a.h]);
    expect(s.rata, nama).toBeLessThan(rata);
    expect(s.maks, nama).toBeLessThanOrEqual(maks);
    ukuran.push(isi.length);
  }
  await page.getByRole('radio', { name: 'File lebih kecil' }).check({ force: true });
  await expect(hasil(page)).toHaveCount(0);
  await proses(page);
  for (const [i, x] of L.entries()) expect((await unduh(page, `Unduh ${x.name.replace('png', 'jpg')}`)).isi.length).toBeLessThan(ukuran[i]);
});

test('PNG ke JPG: saran muncul hanya bila JPG lebih besar dari PNG, tanpa mengganti pilihan', async ({ page }) => {
  await buka(page, JPG);
  await proses(page, [f('garis.png', await gambar(page, 'garis')), f('foto.png', await gambar(page, 'foto', 400, 300))]);
  const saran = (i: number) => hasil(page).locator('.bk-l > li').nth(i).locator('.bk-n');
  await expect(saran(0)).toHaveText('JPG ini lebih besar dari PNG aslinya. Coba pilih "File lebih kecil", atau tetap pakai PNG-nya.');
  await expect(saran(1)).toHaveCount(0);
  await expect(page.getByRole('radio', { name: 'Kualitas tertinggi' })).toBeChecked();
  await page.getByRole('radio', { name: 'File lebih kecil' }).check({ force: true });
  await proses(page);
  await expect(saran(0)).toHaveText('JPG ini lebih besar dari PNG aslinya. Lebih baik tetap pakai PNG-nya.');
});

test('PNG ke JPG: warna latar hanya ditawarkan bila ada bagian transparan', async ({ page }) => {
  await buka(page, JPG);
  await pilih(page, [f('pekat.png', png({ w: 9, h: 9, tipe: 6, titik: () => [1, 2, 3, 255] }))]);
  await expect(utama(page)).toBeEnabled();
  await expect(page.locator('#k-latar')).toHaveCount(0);
  await proses(page, [f('tembus.png', png({ w: 32, h: 32, tipe: 6, titik: (x) => (x < 16 ? [0, 0, 0, 0] : [0, 0, 200, 255]) }))]);
  const kiri = async () => { const p = await piksel(page, (await unduh(page, 'Unduh tembus.jpg')).isi); return [...p.d.subarray(4 * 32 * 5 + 8, 4 * 32 * 5 + 11)]; };
  for (const v of await kiri()) expect(v).toBeGreaterThan(252);
  await page.locator('#k-latar').fill('#ff8000');
  await expect(hasil(page)).toHaveCount(0);
  await proses(page);
  const [r, g, b] = await kiri();
  expect(Math.abs(r - 255) + Math.abs(g - 128) + b).toBeLessThan(9);
});

test('PNG 16 bit, palet, interlace, 1 x 1, dan sangat panjang; APNG memakai gambar pertama', async ({ page }) => {
  await buka(page, JPG);
  await pilih(page, [
    f('enambelas.png', png({ w: 9, h: 9, bit: 16, titik: () => [40000, 1000, 1000] })),
    f('palet.png', png({ w: 9, h: 9, tipe: 3, bit: 4, titik: () => [1], awal: [chunk('PLTE', [0, 0, 0, 10, 200, 10])] })),
    f('jalin.png', png({ w: 9, h: 9, interlace: true, titik: () => [10, 200, 10] })),
    f('satu.png', png({ w: 1, h: 1, titik: () => [10, 200, 10] })), f('panjang.png', png({ w: 3, h: 20000, titik: () => [10, 200, 10] })),
    f('gerak.png', apng(16, 16, () => [10, 200, 10])),
  ]);
  await expect(baris(page).nth(0)).toContainText('16 bit menjadi 8 bit');
  await expect(baris(page).nth(5)).toContainText('hanya gambar pertama yang dipakai');
  await proses(page);
  for (const [n, w, h] of [['palet', 9, 9], ['jalin', 9, 9], ['satu', 1, 1], ['panjang', 3, 20000], ['gerak', 16, 16]] as const) {
    const p = await piksel(page, (await unduh(page, `Unduh ${n}.jpg`)).isi);
    expect([p.w, p.h], n).toEqual([w, h]);
    expect(Math.abs(p.d[0] - 10) + Math.abs(p.d[1] - 200) + Math.abs(p.d[2] - 10), n).toBeLessThan(8);
  }
});

/* ---------- JPG ke PNG ---------- */

for (const cadangan of [false, true])
  test(`JPG ke PNG: piksel sama persis dengan JPG yang dibuka browser, EXIF 1 sampai 8${cadangan ? ' (tanpa OffscreenCanvas)' : ''}`, async ({ page }) => {
    if (cadangan) await tanpaOffscreen(page);
    const ok = guard(page);
    await buka(page, PNG);
    await expect(page.locator('.tb')).toContainText('biasanya membesar');
    const L = [f('biasa.jpg', foto()), f('progresif.jpg', foto({ progresif: true })), f('abu.jpg', foto({ komp: 1 })), f('srgb.jpg', foto({ icc: icc(false) }))];
    for (let o = 1; o <= 8; o++) L.push(f(`exif${o}.jpg`, foto({ orient: o, gps: true })));
    await proses(page, L);
    const zip = unzipSync((await unduh(page, 'Unduh Semua (ZIP)')).isi);
    expect(Object.keys(zip)).toHaveLength(L.length);
    for (const x of L) {
      const isi = Buffer.from(zip[x.name.replace('jpg', 'png')]), a = await piksel(page, x.buffer), b = await piksel(page, isi);
      const tegak = /exif[5-8]/.test(x.name);
      expect([b.w, b.h], x.name).toEqual(tegak ? [H, W] : [W, H]);
      expect([a.w, a.h], x.name).toEqual([b.w, b.h]);
      expect(selisih(a.d, b.d).maks, x.name).toBe(0);
      expect(isi.toString('latin1')).not.toMatch(/RAHASIA/); // WebKit menulis eXIf sendiri berisi ukuran gambar
    }
    ok();
  });

test('foto berwarna lebar (Display P3) tetap berwarna sama, dan CMYK diberi tahu', async ({ page }) => {
  await buka(page, PNG);
  const p3 = foto({ icc: icc(), warna: (x) => (x < W / 2 ? [255, 0, 0] : [0, 255, 0]) });
  await pilih(page, [f('p3.jpg', p3), f('cetak.jpg', foto({ komp: 4, warna: () => [0, 200, 200, 0] }))]);
  await expect(baris(page).nth(1)).toContainText('CMYK diubah ke RGB');
  await proses(page);
  const { isi } = await unduh(page, 'Unduh p3.png'), a = await piksel(page, p3, true), b = await piksel(page, isi, true);
  expect([...a.d.subarray(0, 3)], 'browser membaca profil P3').toEqual([255, 0, 0].map((v) => expect.closeTo(v, -0.5)));
  expect(selisih(a.d, b.d).maks).toBeLessThanOrEqual(2);
  const c = await piksel(page, (await unduh(page, 'Unduh cetak.png')).isi);
  expect(c.d[0], 'merah, bukan warna terbalik').toBeGreaterThan(150);
  expect(c.d[1]).toBeLessThan(130);
});

/* ---------- banyak file, batas, dan penolakan ---------- */

test('banyak file dengan satu rusak: yang lain tetap jadi, nama kembar bernomor, ZIP utuh', async ({ page }) => {
  const ok = guard(page);
  await buka(page, JPG);
  await pilih(page, [f('foto.png', gambarPng(30, 20)), f('foto.png', gambarPng(31, 20)), f('rusak.png', gambarPng().subarray(0, 90)), f('liburan 🏖️.png', gambarPng(32, 20))]);
  await expect(baris(page).nth(2)).toContainText('terpotong');
  await expect(utama(page)).toHaveText(/3 File/);
  await proses(page);
  const z = await unduh(page, 'Unduh Semua (ZIP)');
  expect(z.nama).toBe('gambar-jpg.zip');
  const isi = unzipSync(z.isi);
  expect(Object.keys(isi)).toEqual(['foto.jpg', 'foto (2).jpg', 'liburan 🏖️.jpg']);
  for (const [i, b] of Object.values(isi).entries()) expect((await piksel(page, Buffer.from(b))).w).toBe(30 + i);
  ok();
});

test('jenis lain, ekstensi palsu, 0 byte, resolusi, ukuran, dan jumlah file ditolak dengan pesan', async ({ page }) => {
  await buka(page, PDF);
  const besar = foto(), i = besar.indexOf(Buffer.from([0xff, 0xc0]));
  besar.writeUInt16BE(9000, i + 5);
  besar.writeUInt16BE(9000, i + 7);
  const T: [string, Buffer, string][] = [
    ['a.jpg', Buffer.from('\0\0\0\x18ftypheic\0\0\0\0mif1', 'latin1'), 'HEIC'], ['b.png', Buffer.from('GIF89a'), 'GIF'], ['c.png', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), 'SVG'],
    ['d.jpg', Buffer.alloc(0), '0 byte'], ['<img src=x onerror=alert(1)>.jpg', Buffer.from('halo'), 'bukan gambar'], ['f.jpg', besar, '81 MP'], ['g.jpg', Buffer.alloc(25 * 1024 ** 2 + 1), '25 MB'],
  ];
  await pilih(page, T.map(([n, b]) => f(n, b)));
  for (const [k, [n, , m]] of T.entries()) { await expect(baris(page).nth(k)).toContainText(n); await expect(baris(page).nth(k).locator('.bad'), n).toContainText(m); }
  await expect(utama(page)).toBeDisabled();
  await pilih(page, Array.from({ length: 15 }, (_, k) => f(`n${k}.png`, gambarPng(8, 8))));
  await expect(baris(page)).toHaveCount(20);
  await expect(page.getByRole('alert').filter({ hasText: 'Maksimal 20 file' })).toContainText('n13.png, n14.png');
  // ekstensi palsu tetapi isinya gambar: tetap diterima
  await page.getByRole('button', { name: 'Hapus semua' }).click();
  await proses(page, [f('sebenarnya-png.jpg', gambarPng())]);
  await expect(hasil(page)).toContainText('1 halaman');
});

test('hapus satu dan hapus semua bisa diurungkan, urutan kembali seperti semula', async ({ page }) => {
  await buka(page, PDF);
  const nama = () => baris(page).locator('b').allTextContents();
  await pilih(page, ['a', 'b', 'c'].map((n) => f(`${n}.png`, gambarPng())));
  await page.getByRole('button', { name: 'Hapus b.png' }).click();
  expect(await nama()).toEqual(['a.png', 'c.png']);
  await expect(page.getByRole('button', { name: 'Hapus c.png' })).toBeFocused();
  await page.locator('#toasts').getByRole('button', { name: 'Urungkan' }).click();
  expect(await nama()).toEqual(['a.png', 'b.png', 'c.png']);
  await page.getByRole('button', { name: 'Hapus semua' }).click();
  await expect(baris(page)).toHaveCount(0);
  await page.locator('#toasts').getByRole('button', { name: 'Urungkan' }).click();
  expect(await nama()).toEqual(['a.png', 'b.png', 'c.png']);
  await expect(utama(page)).toBeEnabled();
});

test('jenis terbalik: pindah ke tool yang tepat dengan membawa filenya lewat memori', async ({ page }) => {
  const ok = guard(page);
  await buka(page, JPG);
  await pilih(page, [f('kamera.jpg', foto()), f('layar.png', gambarPng())]);
  await expect(baris(page).nth(0)).toContainText('Sudah JPG');
  await page.locator('#k-balik').getByRole('button', { name: 'Pindah ke JPG ke PNG' }).click();
  await expect(page).toHaveURL(at(PNG));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('JPG ke PNG');
  await expect(baris(page)).toHaveCount(2);
  await expect(baris(page).nth(1)).toContainText('Sudah PNG');
  await proses(page);
  await expect(hasil(page)).toContainText('kamera.png');
  expect(await jejak(page)).not.toMatch(/kamera|layar/);
  await page.reload();
  await expect(baris(page)).toHaveCount(0);
  ok();
});

/* ---------- batal, memori, dan perangkat yang tidak sanggup ---------- */

/** Tahan perintah berat di pintu Worker agar uji tidak bergantung pada kecepatan mesin. */
const tahanWorker = (page: Page) => page.addInitScript(() => {
  const w = window as unknown as { __tahan: boolean; __henti: number; __pekerja: Worker[] };
  w.__tahan = true;
  w.__henti = 0;
  w.__pekerja = [];
  const kirim = Worker.prototype.postMessage, henti = Worker.prototype.terminate;
  Worker.prototype.postMessage = function (this: Worker, m: { p: { apa: string } }) {
    if (!w.__pekerja.includes(this)) w.__pekerja.push(this);
    if (m.p.apa === 'periksa' || !w.__tahan) kirim.call(this, m);
  } as typeof kirim;
  Worker.prototype.terminate = function () { w.__henti++; henti.call(this); };
});

test('Batal: Worker diakhiri, tidak ada hasil sebagian, daftar tetap ada, dan bisa dijalankan lagi', async ({ page }) => {
  await tahanWorker(page);
  await buka(page, JPG);
  await pilih(page, [f('a.png', gambarPng()), f('b.png', gambarPng())]);
  await expect(utama(page)).toBeEnabled();
  await utama(page).click();
  await expect(page.locator('.bk-p')).toContainText('0 dari 2');
  const batal = page.getByRole('button', { name: 'Batal' });
  await expect(batal).toBeFocused();
  await expect(page.locator('#k-file')).toBeDisabled();
  await batal.click();
  await expect(page.locator('#toasts')).toContainText('Dibatalkan');
  await expect(page.locator('.bk-p')).toHaveCount(0);
  await expect(hasil(page)).toHaveCount(0);
  await expect(baris(page)).toHaveCount(2);
  await expect(utama(page)).toBeFocused();
  expect(await page.evaluate(() => (window as unknown as { __henti: number }).__henti)).toBe(1);
  await page.evaluate(() => { (window as unknown as { __tahan: boolean }).__tahan = false; });
  await proses(page);
  await expect(hasil(page)).toContainText('2 JPG siap diunduh');
});

test('Urungkan saat proses berjalan membatalkannya, dan sesudah pindah halaman tidak menyalakan Worker lagi', async ({ page }) => {
  await tahanWorker(page);
  const ok = guard(page);
  await buka(page, PDF);
  await pilih(page, [f('a.png', gambarPng()), f('b.png', gambarPng())]);
  const urungkan = page.locator('#toasts').getByRole('button', { name: 'Urungkan' });
  await page.getByRole('button', { name: 'Hapus a.png' }).click();
  await utama(page).click();
  await expect(page.locator('.bk-p')).toBeVisible();
  await urungkan.click();
  await expect(page.locator('.bk-p')).toHaveCount(0);
  await expect(hasil(page)).toHaveCount(0);
  await expect(baris(page).locator('b')).toHaveText(['a.png', 'b.png']);
  await page.evaluate(() => { (window as unknown as { __tahan: boolean }).__tahan = false; });
  await proses(page);
  await expect(hasil(page)).toContainText('2 halaman');
  expect(page.workers(), 'Worker diakhiri setelah selesai').toHaveLength(0);
  await page.getByRole('button', { name: 'Hapus b.png' }).click();
  await page.locator('.crumb').getByRole('link', { name: 'Tools' }).click();
  await expect(page).toHaveURL(at('/tools/'));
  await urungkan.click();
  await page.waitForTimeout(300);
  expect(page.workers()).toHaveLength(0);
  ok();
});

test('Worker mati di tengah jalan: pesan memori, daftar file tetap ada, dan bisa dicoba lagi', async ({ page }) => {
  await tahanWorker(page);
  await buka(page, PDF);
  await pilih(page, [f('a.png', gambarPng())]);
  await expect(utama(page)).toBeEnabled();
  await utama(page).click();
  await page.evaluate(() => {
    const w = window as unknown as { __tahan: boolean; __pekerja: Worker[] };
    w.__tahan = false;
    w.__pekerja.at(-1)!.dispatchEvent(new ErrorEvent('error', { cancelable: true }));
  });
  await expect(page.getByRole('alert').filter({ hasText: 'Perangkat' })).toHaveText('Perangkat kehabisan memori. Kurangi jumlah file.');
  await expect(baris(page)).toHaveCount(1);
  await expect(hasil(page)).toHaveCount(0);
  await proses(page);
  await expect(hasil(page)).toContainText('PDF siap');
});

test('canvas yang melewati batas perangkat menjadi galat file itu, bukan gambar kosong atau diperkecil', async ({ page }) => {
  await tanpaOffscreen(page);
  await page.addInitScript(() => {
    // tiru batas canvas: di atas 1.000 px semua gambar diabaikan diam-diam
    const asli = CanvasRenderingContext2D.prototype.fillRect;
    CanvasRenderingContext2D.prototype.fillRect = function (...a) { if (this.canvas.width * this.canvas.height <= 1000) asli.apply(this, a); };
  });
  await buka(page, JPG);
  await proses(page, [f('besar.png', gambarPng(50, 40)), f('kecil.png', gambarPng(20, 20))]);
  await expect(hasil(page).locator('.bk-e')).toHaveCount(1);
  await expect(hasil(page).locator('.bk-e')).toContainText('besar.png tidak ikut. Perangkat ini tidak sanggup membuka gambar pada resolusi penuh.');
  await expect(hasil(page).locator('.bk-l li')).toHaveCount(1);
});

/* ---------- Gambar ke PDF ---------- */

const bukaPdf = async (b: Buffer) => {
  const doc = await PDFDocument.load(new Uint8Array(b));
  return doc.getPages().map((p) => {
    const X = p.node.Resources()!.lookup(PDFName.of('XObject'), PDFDict), g = X.lookup(X.keys()[0]) as PDFRawStream;
    const n = (k: string) => g.dict.lookup(PDFName.of(k), PDFNumber).asNumber();
    return { mm: [p.getWidth(), p.getHeight()].map((v) => Math.round(v * 25.4 / 72)), w: n('Width'), h: n('Height'), isi: Buffer.from(g.contents) };
  });
};
/** Gambar setiap halaman dengan pdf.js; kembalikan warna di titik-titik relatif halaman (0 sampai 1). */
const lihatPdf = (page: Page, b: Buffer, titik: [number, number][]) => page.evaluate(async ([pdf, lib, worker, titik]) => {
  const js = (s: string) => URL.createObjectURL(new Blob([s], { type: 'text/javascript' }));
  const pdfjs = await import(/* @vite-ignore */ js(lib));
  pdfjs.GlobalWorkerOptions.workerSrc = js(worker);
  const doc = await pdfjs.getDocument({ data: Uint8Array.from(atob(pdf), (c) => c.charCodeAt(0)) }).promise, L: number[][][] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const pg = await doc.getPage(i), v = pg.getViewport({ scale: 1 }), c = document.createElement('canvas');
    c.width = v.width;
    c.height = v.height;
    await pg.render({ canvas: c, viewport: v }).promise;
    L.push(titik.map(([x, y]) => [...c.getContext('2d')!.getImageData(Math.floor(x * c.width), Math.floor(y * c.height), 1, 1).data.subarray(0, 3)]));
  }
  return L;
}, [b.toString('base64'), PDFJS, PDFJS_WORKER, titik] as const);
const dekat = (a: number[], b: number[], batas = 12) => Math.max(...a.map((v, i) => Math.abs(v - b[i]))) <= batas;

test('Gambar ke PDF: urutan lewat Naik, Turun, dan seret; data JPG sama persis dan GPS hilang', async ({ page }) => {
  const ok = guard(page);
  await buka(page, PDF);
  const a = foto({ gps: true, orient: 6, komentar: 'KOMENTAR-RAHASIA' }), b = gambarPng(50, 30), c = jpg({ w: 24, h: 40, warna, progresif: true });
  await pilih(page, [f('a.jpg', a), f('b.png', b), f('c.jpg', c)]);
  const nama = () => baris(page).locator('b').allTextContents();
  await page.getByRole('button', { name: 'Turun: a.jpg' }).click();
  expect(await nama()).toEqual(['b.png', 'a.jpg', 'c.jpg']);
  await expect(page.getByRole('button', { name: 'Turun: a.jpg' })).toBeFocused();
  await page.getByRole('button', { name: 'Naik: c.jpg' }).click();
  expect(await nama()).toEqual(['b.png', 'c.jpg', 'a.jpg']);
  await baris(page).nth(2).dragTo(baris(page).nth(0));
  expect(await nama()).toEqual(['a.jpg', 'b.png', 'c.jpg']);
  await baris(page).nth(2).dragTo(baris(page).nth(1));
  expect(await nama()).toEqual(['a.jpg', 'c.jpg', 'b.png']);
  await proses(page);
  await expect(hasil(page)).toContainText('3 halaman');
  const r = await unduh(page, 'Unduh PDF'), P = await bukaPdf(r.isi);
  expect(r.nama).toBe('gambar.pdf');
  expect(P.map((p) => [p.w, p.h])).toEqual([[W, H], [24, 40], [50, 30]]);
  expect(P.map((p) => p.mm)).toEqual([[210, 297], [210, 297], [297, 210]]);
  const inti = (x: Buffer) => x.subarray(x.indexOf(Buffer.from([0xff, 0xdb])));
  expect(a.toString('latin1')).toContain('GPS-RAHASIA');
  expect(inti(P[0].isi).equals(inti(a))).toBe(true);
  expect(P[1].isi.equals(c)).toBe(true);
  expect(r.isi.toString('latin1')).not.toMatch(/RAHASIA|Exif|ns\.adobe/);
  ok();
});

test('Gambar ke PDF: orientasi EXIF, CMYK, abu, PNG, dan WebP tampil benar saat dibuka pdf.js', async ({ page }) => {
  await buka(page, PDF);
  await page.getByRole('radio', { name: 'Ikuti gambar' }).check({ force: true });
  await expect(page.locator('.tb legend', { hasText: 'Arah halaman' })).toBeHidden();
  await page.locator('[name=g-margin][value=tanpa]').check({ force: true });
  const L = Array.from({ length: 8 }, (_, i) => f(`${i + 1}.jpg`, foto({ orient: i + 1 })));
  L.push(f('cmyk.jpg', foto({ komp: 4, warna: () => [0, 200, 200, 0] })), f('abu.jpg', foto({ komp: 1, warna: () => [90, 90, 90] })), f('tembus.png', png({ w: W, h: H, tipe: 6, titik: (x) => (x < W / 2 ? [0, 0, 0, 0] : [0, 0, 200, 255]) })));
  const webp = await page.evaluate(async () => {
    const c = document.createElement('canvas');
    c.width = 40; c.height = 24;
    const g = c.getContext('2d')!;
    [['#dc1e1e', 0, 0], ['#1eaa3c', 20, 0], ['#1e3cc8', 0, 12], ['#ebc828', 20, 12]].forEach(([w, x, y]) => { g.fillStyle = w as string; g.fillRect(x as number, y as number, 20, 12); });
    return c.toDataURL('image/webp', 1);
  });
  const adaWebp = webp.startsWith('data:image/webp'); // Safari tidak bisa membuat WebP
  if (adaWebp) L.push(f('w.webp', webpExif(Buffer.from(webp.split(',')[1], 'base64'), W, H, 6)));
  await proses(page, L);
  await expect(hasil(page).locator('.bk-e')).toHaveCount(0);
  const { isi } = await unduh(page, 'Unduh PDF'), T = [[0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]] as [number, number][], S = await lihatPdf(page, isi, T);
  for (let i = 0; i < (adaWebp ? 9 : 8); i++) {
    const k = i === 8 ? 11 : i, acuan = await piksel(page, i === 8 ? foto({ orient: 6 }) : L[i].buffer);
    T.forEach(([x, y], j) => {
      const p = (Math.floor(y * acuan.h) * acuan.w + Math.floor(x * acuan.w)) * 4, a = [...acuan.d.subarray(p, p + 3)];
      expect(dekat(S[k][j], a), `${L[k].name} titik ${j}: ${S[k][j]} vs ${a}`).toBe(true);
    });
  }
  const [r, g] = S[8][0];
  expect(r > 150 && g < 130, `CMYK merah: ${S[8][0]}`).toBe(true);
  expect(dekat(S[9][0], [90, 90, 90]), `abu: ${S[9][0]}`).toBe(true);
  expect(S[10][0]).toEqual([255, 255, 255]);
  expect(dekat(S[10][1], [0, 0, 200]), `biru: ${S[10][1]}`).toBe(true);
});

test('Gambar ke PDF: ukuran, arah, dan margin mengikuti pilihan; Bagikan hanya bila didukung', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __bagi: string[] };
    w.__bagi = [];
    Object.assign(navigator, { canShare: () => true, share: async (d: ShareData) => { w.__bagi.push(d.files![0].name + ' ' + d.files![0].type); } });
  });
  await buka(page, PDF);
  await pilih(page, [f('Struk Makan.jpg', foto())]);
  const atur = async (k: string, v: string) => page.locator(`[name=g-${k}][value=${v}]`).evaluate((e: HTMLInputElement) => e.click()); // toast bisa menutupi pilihannya
  for (const [u, a, mm] of [['a4', 'otomatis', [297, 210]], ['f4', 'tegak', [215, 330]], ['letter', 'mendatar', [279, 216]]] as const) {
    await atur('ukuran', u);
    await atur('arah', a);
    await proses(page);
    const r = await unduh(page, 'Unduh PDF');
    expect(r.nama).toBe('Struk Makan.pdf');
    expect((await bukaPdf(r.isi))[0].mm).toEqual(mm);
  }
  await atur('ukuran', 'a4');
  await atur('arah', 'otomatis');
  await atur('margin', 'normal');
  await proses(page);
  const [[tepi, dalam]] = await lihatPdf(page, (await unduh(page, 'Unduh PDF')).isi, [[0.05, 0.5], [0.15, 0.3]]);
  expect(tepi).toEqual([255, 255, 255]);
  expect(dalam).not.toEqual([255, 255, 255]);
  await hasil(page).getByRole('button', { name: 'Bagikan' }).click();
  expect(await page.evaluate(() => (window as unknown as { __bagi: string[] }).__bagi)).toEqual(['Struk Makan.pdf application/pdf']);
});

test('Gambar ke PDF tanpa OffscreenCanvas: hasil sama, tanpa Worker', async ({ page }) => {
  await tanpaOffscreen(page);
  const ok = guard(page);
  await buka(page, PDF);
  await proses(page, [f('a.jpg', foto()), f('b.png', gambarPng())]);
  expect((await bukaPdf((await unduh(page, 'Unduh PDF')).isi)).map((p) => p.w)).toEqual([W, W]);
  expect(page.workers()).toHaveLength(0);
  ok();
});

/* ---------- akses ---------- */

test('keyboard: memilih, mengurutkan, membuat, dan mengunduh tanpa tetikus', async ({ page, browserName }) => {
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'; // Safari melewati tombol dengan Tab biasa
  const ke = async (nama: string | RegExp) => {
    const t = page.getByRole('button', { name: nama });
    for (let i = 0; i < 25 && !(await t.evaluate((e) => e === document.activeElement)); i++) await page.keyboard.press(tab);
    await expect(t).toBeFocused();
  };
  await buka(page, PDF);
  await page.locator('#g-file').focus();
  const [pemilih] = await Promise.all([page.waitForEvent('filechooser'), page.keyboard.press(browserName === 'webkit' ? 'Space' : 'Enter')]);
  await pemilih.setFiles([f('a.png', gambarPng()), f('b.png', gambarPng(30, 50))]);
  await expect(utama(page)).toBeEnabled();
  await ke('Turun: a.png');
  await page.keyboard.press('Enter');
  await expect(baris(page).nth(0)).toContainText('b.png');
  await ke(/^Buat PDF/);
  await page.keyboard.press('Enter');
  await expect(hasil(page).getByRole('heading')).toBeFocused();
  await ke('Unduh PDF');
  const [d] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]);
  expect((await bukaPdf(readFileSync(await d.path()))).map((p) => p.w)).toEqual([30, W]);
});

test('file yang dipilih sebelum JavaScript siap tidak hilang', async ({ page }) => {
  let lepas = () => {};
  const tahan = new Promise<void>((r) => { lepas = r; });
  await page.route(/\/_next\/.*\.js/, async (r) => { await tahan; await r.continue(); });
  await page.goto(at(JPG), { waitUntil: 'commit' });
  await pilih(page, [f('awal.png', gambarPng())]);
  lepas();
  await expect(baris(page)).toContainText('awal.png');
  await expect(utama(page)).toBeEnabled();
});

test('file yang dijatuhkan di halaman masuk daftar tanpa meninggalkan halaman', async ({ page }) => {
  await buka(page, JPG);
  await page.evaluate((b) => {
    const d = new DataTransfer();
    d.items.add(new File([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], 'jatuh.png', { type: 'image/png' }));
    const kirim = (t: string) => document.querySelector('footer')!.dispatchEvent(new DragEvent(t, { dataTransfer: d, bubbles: true, cancelable: true }));
    if (kirim('dragover') || kirim('drop')) throw new Error('browser akan membuka filenya');
  }, gambarPng().toString('base64'));
  await expect(baris(page)).toContainText('jatuh.png');
});

for (const w of [360, 390, 768, 1440])
  test(`tata letak ${w}px: target sentuh minimal 44 px dan tanpa gulir samping, dengan nama panjang`, async ({ browser, browserName }) => {
    const c = await browser.newContext({ viewport: { width: w, height: 844 }, ...(w < 1000 && browserName !== 'firefox' ? { hasTouch: true, isMobile: true } : {}) });
    const page = await c.newPage();
    for (const url of SEMUA) {
      await buka(page, url);
      const benar = url === PNG ? foto() : png({ w: 20, h: 20, tipe: 6, titik: () => [1, 2, 3, 90] });
      await proses(page, [f('n'.repeat(120) + '.png', benar), f('b.png', benar), f('salah.png', Buffer.from('x')), f('terbalik.jpg', url === PNG ? gambarPng() : foto())]);
      const kecil = await page.locator('.tb :is(button,input,label.btn)').evaluateAll((L) => L.filter((e) => e.checkVisibility() && !e.matches('[type=file]')).map((e) => {
        const r = e.getBoundingClientRect();
        return [e.textContent || e.id, Math.round(r.width), Math.round(r.height)] as const;
      }).filter(([, a, b]) => a < 44 || b < 44));
      expect(kecil, url).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), url).toBeLessThanOrEqual(w);
    }
    await c.close();
  });

for (const w of [390, 1440])
  test(`axe WCAG 2.2 AA: daftar, progres, galat, dan hasil (${w}px)`, async ({ page }) => {
    await tahanWorker(page);
    await page.setViewportSize({ width: w, height: 900 });
    for (const url of SEMUA) {
      await buka(page, url);
      const cek = async (apa: string) => {
        const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
        expect(r.violations.map((v) => `${url} ${apa} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
      };
      await cek('kosong');
      const benar = url === PNG ? foto() : png({ w: 20, h: 20, tipe: 6, titik: () => [1, 2, 3, 90] });
      await pilih(page, [f('a.png', benar), f('b.png', benar), f('c.png', Buffer.from('x')), f('d.jpg', url === PNG ? gambarPng() : foto())]);
      await expect(utama(page)).toBeEnabled();
      await cek('daftar');
      await utama(page).click();
      await expect(page.locator('.bk-p')).toBeVisible();
      await cek('progres');
      await page.getByRole('button', { name: 'Batal' }).click();
      await page.evaluate(() => { (window as unknown as { __tahan: boolean }).__tahan = false; });
      await proses(page);
      await cek('hasil');
    }
  });

test('pesan yang sama tidak menumpuk', async ({ page }) => {
  await tahanWorker(page);
  await buka(page, JPG);
  await pilih(page, [f('a.png', gambarPng())]);
  for (let i = 0; i < 3; i++) {
    await utama(page).click();
    await page.getByRole('button', { name: 'Batal' }).click();
    await expect(utama(page)).toBeFocused();
  }
  await expect(page.locator('#toasts .toast')).toHaveCount(1);
});

test.describe('tanpa JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('judul, tombol pilih file, pesan, dan panduan terlihat', async ({ page }) => {
    for (const url of SEMUA) {
      await page.goto(at(url));
      await expect(page.locator('h1')).toBeVisible();
      await expect(page.locator('.bk-z label')).toBeVisible();
      await expect(page.locator('noscript .nojs')).toBeVisible();
      await expect(page.locator('.guide ol li')).toHaveCount(4);
      await expect(page.locator('.tb')).toContainText(/Resolusi tetap/);
    }
  });
});

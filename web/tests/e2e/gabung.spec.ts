/* Gabung PDF dan sambungannya dari dialog sukses dokumen. Semua file dibuat tests/contoh/, tanpa data orang sungguhan. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { PDFDocument } from '@cantoo/pdf-lib';
import { expect, test, type Page } from '@playwright/test';
import { jpg, png, sudut } from '../contoh/gambar';
import { berlapis, bertaut, formulir, pdf, polos } from '../contoh/pdf';
import { at, guard, keepSample, openEditor, pemilihFile } from './helpers';

const req = createRequire(__filename);
const PDFJS = readFileSync(req.resolve('pdfjs-dist/build/pdf.min.mjs'), 'utf8');
const PDFJS_WORKER = readFileSync(req.resolve('pdfjs-dist/build/pdf.worker.min.mjs'), 'utf8');
const URL_G = '/tools/gabung-pdf/', LAMARAN = 'surat-lamaran-kerja';

type F = { name: string; mimeType: string; buffer: Buffer };
const f = (name: string, buffer: Buffer): F => ({ name, buffer, mimeType: name.endsWith('.pdf') ? 'application/pdf' : name.endsWith('.png') ? 'image/png' : 'image/jpeg' });
const kunci = (n: string) => readFileSync(join(__dirname, '../contoh/sandi', n + '.pdf'));
const ijazah = () => jpg({ w: 40, h: 60, warna: sudut(40, 60) });

const buka = async (page: Page) => { await page.goto(at(URL_G)); await page.waitForLoadState('networkidle'); };
const pilih = (page: Page, L: F[]) => page.locator('#gb-file').setInputFiles(L);
const baris = (page: Page) => page.locator('.bk-h + .bk-l > li');
const nama = (page: Page) => baris(page).locator('b').allTextContents();
const hasil = (page: Page) => page.locator('.bk-r');
const utama = (page: Page) => page.locator('.tb > .tb-act .btn.pri');
const proses = async (page: Page, L?: F[]) => {
  if (L) await pilih(page, L);
  await expect(utama(page)).toBeEnabled();
  await utama(page).click();
  await expect(hasil(page)).toBeVisible();
};
const unduh = async (page: Page) => {
  const [d] = await Promise.all([page.waitForEvent('download'), hasil(page).getByRole('button', { name: 'Unduh PDF' }).click()]);
  return { nama: d.suggestedFilename(), isi: readFileSync(await d.path()) };
};
const jejak = (page: Page) => page.evaluate(async () => {
  const L: unknown[] = [{ ...localStorage }, { ...sessionStorage }, document.cookie, history.state, location.href];
  for (const { name } of await indexedDB.databases()) {
    L.push(`basis:${name}`);
    const db = await new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open(name!); r.onsuccess = () => ok(r.result); r.onerror = no; });
    for (const s of db.objectStoreNames) L.push(await new Promise((ok) => { const r = db.transaction(s).objectStore(s).getAll(); r.onsuccess = () => ok(r.result); }));
    db.close();
  }
  return JSON.stringify(L);
});

/** Teks tiap halaman, dan selisih warna terbesar terhadap halaman asalnya, menurut pdf.js. */
const bandingkan = (page: Page, asal: [Buffer, number[]][], jadi: Buffer) => page.evaluate(async ([asal, jadi, lib, worker]) => {
  const js = (s: string) => URL.createObjectURL(new Blob([s], { type: 'text/javascript' }));
  const pdfjs = await import(/* @vite-ignore */ js(lib));
  pdfjs.GlobalWorkerOptions.workerSrc = js(worker);
  const muat = (b: string) => pdfjs.getDocument({ data: Uint8Array.from(atob(b), (c) => c.charCodeAt(0)), verbosity: 0 }).promise;
  const lihat = async (doc: Awaited<ReturnType<typeof muat>>, i: number) => {
    const p = await doc.getPage(i), v = p.getViewport({ scale: 1 }), c = document.createElement('canvas');
    c.width = v.width;
    c.height = v.height;
    await p.render({ canvas: c, viewport: v }).promise;
    const t = await p.getTextContent();
    return { teks: t.items.map((x: { str?: string }) => x.str ?? '').join('').trim() as string, w: c.width, h: c.height, d: c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data };
  };
  const J = await muat(jadi), L: { teks: string; asal: string; ukuran: string; sama: boolean; selisih: number; warna: number }[] = [];
  for (const [b, hal] of asal) {
    const A = await muat(b);
    for (const h of hal) {
      const a = await lihat(A, h), k = await lihat(J, L.length + 1);
      let selisih = 0, warna = 0;
      for (let i = 0; i < a.d.length; i++) { selisih = Math.max(selisih, Math.abs(a.d[i] - k.d[i])); if (a.d[i] < 200) warna++; }
      L.push({ teks: k.teks, asal: a.teks, ukuran: `${k.w}x${k.h}`, sama: a.w === k.w && a.h === k.h, selisih, warna });
    }
  }
  return { halaman: J.numPages as number, L };
}, [asal.map(([b, h]) => [b.toString('base64'), h] as const), jadi.toString('base64'), PDFJS, PDFJS_WORKER] as const);
const jumlah = async (b: Buffer) => (await PDFDocument.load(new Uint8Array(b))).getPageCount();

/** Tahan penggabungan di pintu Worker agar uji tidak bergantung pada kecepatan mesin. */
const tahanWorker = (page: Page) => page.addInitScript(() => {
  const w = window as unknown as { __tahan: boolean; __pekerja: Worker[]; __siap?: Worker };
  w.__tahan = true;
  w.__pekerja = [];
  const kirim = Worker.prototype.postMessage;
  Worker.prototype.postMessage = function (this: Worker, m: { p?: { apa: string } }) {
    if (!w.__pekerja.includes(this)) {
      w.__pekerja.push(this);
      this.addEventListener('message', (e) => { if (e.data === 'siap') w.__siap = this; });
    }
    if (m.p?.apa !== 'gabung' || !w.__tahan) kirim.call(this, m);
  } as typeof kirim;
});
const lepaskan = (page: Page) => page.evaluate(() => { (window as unknown as { __tahan: boolean }).__tahan = false; });

/* ---------- menggabung ---------- */

test('PDF dan gambar: total halaman, rentang, urutan, nama hasil, dan tanpa jejak atau pengiriman', async ({ page }) => {
  const ok = guard(page);
  await buka(page);
  await expect(utama(page)).toBeDisabled();
  await pilih(page, [f('Rahasia A.pdf', polos('A', 5))]);
  await expect(baris(page)).toContainText('5 halaman, siap');
  await expect(utama(page)).toBeDisabled();
  await expect(page.locator('#gb-kurang')).toHaveText('Perlu minimal 2 file yang siap.');
  await pilih(page, [f('b.pdf', polos('B', 2)), f('ijazah.jpg', ijazah())]);
  await expect(baris(page).nth(2)).toContainText('40 x 60 px, menjadi 1 halaman A4, siap');
  await expect(page.locator('.gb-t')).toHaveText('Total 8 halaman dari 3 file yang siap.');
  await baris(page).nth(0).getByLabel('Halaman yang diambil').fill('1-2, 5');
  await expect(page.locator('.gb-t')).toContainText('Total 6 halaman');
  await page.getByRole('button', { name: 'Naik: b.pdf' }).click();
  expect(await nama(page)).toEqual(['b.pdf', 'Rahasia A.pdf', 'ijazah.jpg']);
  await page.getByLabel('Nama file hasil').fill('Berkas: Lamaran/2026.pdf');
  await proses(page);
  await expect(hasil(page).getByRole('heading')).toBeFocused();
  await expect(hasil(page)).toContainText('Berkas- Lamaran-2026.pdf');
  await expect(hasil(page)).toContainText('6 halaman');
  const r = await unduh(page);
  expect(r.nama).toBe('Berkas- Lamaran-2026.pdf');
  const b = await bandingkan(page, [[polos('B', 2), [1, 2]], [polos('A', 5), [1, 2, 5]]], r.isi);
  expect(b.halaman).toBe(6);
  expect(b.L.map((h) => h.teks)).toEqual(['B 1', 'B 2', 'A 1', 'A 2', 'A 5']);
  expect(r.isi.includes(ijazah()), 'JPG masuk apa adanya').toBe(true);
  expect(await jejak(page)).not.toMatch(/Rahasia|ijazah|praktisin\.|basis:praktisin/i);
  ok();
});

test('tampilan halaman sama sebelum dan sesudah digabung: rotasi, CropBox, formulir, lapisan, dan anotasi', async ({ page }) => {
  await buka(page);
  const putar = pdf([{ teks: 'P90', putar: 90 }, { teks: 'P180', putar: 180, crop: [50, 60, 260, 300] }, { teks: 'P270', kotak: [-20, -30, 380, 270], putar: 270 }, { teks: 'A4', kotak: [0, 0, 595, 842] }]);
  const asal: [Buffer, number[]][] = [[putar, [1, 2, 3, 4]], [formulir({ ttd: true }), [1]], [berlapis(), [1]], [bertaut(), [1, 2, 3]]];
  await proses(page, asal.map(([b], i) => f(`${i}.pdf`, b)));
  const b = await bandingkan(page, asal, (await unduh(page)).isi);
  expect(b.halaman).toBe(9);
  expect(b.L.map((h) => h.ukuran)).toEqual(['400x300', '210x240', '300x400', '595x842', '300x400', '300x400', '300x400', '300x400', '300x400']);
  for (const h of b.L) {
    expect(h.sama, h.teks).toBe(true);
    // pdf.js tidak menghitung isian formulir asli sebagai teks halaman; di hasil, isian itu sudah menjadi teks biasa
    expect(h.teks).toBe(h.asal === 'Formulir' ? 'FormulirISIAN-TETAP' : h.asal);
    expect(h.warna, `${h.teks} tidak kosong`).toBeGreaterThan(500);
    expect(h.selisih, h.teks).toBeLessThanOrEqual(2);
  }
  expect(b.L[4].teks).toContain('ISIAN-TETAP');
  console.log('selisih warna terbesar per halaman:', b.L.map((h) => h.selisih).join(', '));
});

test('rentang halaman yang salah dijelaskan di barisnya dan menahan tombol Gabung', async ({ page }) => {
  await buka(page);
  await pilih(page, [f('a.pdf', polos('A', 3)), f('b.pdf', polos('B'))]);
  const isian = page.getByLabel('Halaman yang diambil');
  for (const [tulis, pesan] of [['3-1', 'Rentang 3-1 terbalik. Tulis 1-3.'], ['2, 9', 'Halaman 9 tidak ada. PDF ini punya 3 halaman.'], ['dua', 'Contoh: 1-3, 5.']]) {
    await isian.fill(tulis);
    await expect(utama(page)).toBeDisabled();
    await expect(baris(page).nth(0)).toContainText(pesan);
    await expect(page.locator('#gb-kurang')).toContainText('Perbaiki dulu pilihan halaman di a.pdf');
  }
  await isian.fill('3');
  await proses(page);
  expect(await jumlah((await unduh(page)).isi)).toBe(2);
});

test('file yang sama boleh ditambahkan dua kali, nama panjang dan emoji tetap utuh, dan urutan bisa diseret', async ({ page }) => {
  await buka(page);
  const panjang = 'n'.repeat(120) + '.pdf';
  await pilih(page, [f('sama.pdf', polos('S')), f(panjang, polos('P'))]);
  await pilih(page, [f('sama.pdf', polos('S')), f('🎓 ijazah.pdf', polos('E'))]);
  await expect(utama(page)).toBeEnabled();
  expect(await nama(page)).toEqual(['sama.pdf', panjang, 'sama.pdf', '🎓 ijazah.pdf']);
  await baris(page).nth(3).locator('b').dragTo(baris(page).nth(0).locator('b'));
  expect(await nama(page)).toEqual(['🎓 ijazah.pdf', 'sama.pdf', panjang, 'sama.pdf']);
  await proses(page);
  expect(await jumlah((await unduh(page)).isi)).toBe(4);
});

test('satu file rusak, Word, dan PDF yang dibatasi tidak menghapus yang lain dan disebut di hasil', async ({ page }) => {
  const ok = guard(page);
  await buka(page);
  await pilih(page, [f('a.pdf', polos('A')), f('rusak.pdf', polos('x', 6).subarray(0, 900)), f('kosong.pdf', pdf([])), f('surat.docx', Buffer.from('PK\x03\x04' + '\0'.repeat(26) + 'word/document.xml', 'latin1')), f('batas.pdf', kunci('batas-tanpa-sandi')), f('b.pdf', polos('B'))]);
  await expect(utama(page)).toHaveText('Gabung 2 File');
  await expect(baris(page)).toHaveCount(6);
  await expect(page.locator('.gb-t')).toContainText('4 file tidak ikut');
  await proses(page);
  const L = hasil(page).locator('.bk-e');
  await expect(L).toHaveCount(4);
  for (const [i, s] of [/rusak\.pdf tidak ikut\. .*(rusak|terpotong)/, /kosong\.pdf tidak ikut\. .*rusak/, /surat\.docx tidak ikut\. File Word .*Simpan Sebagai PDF/, /batas\.pdf tidak ikut\. PDF ini dibatasi pemiliknya/].entries()) await expect(L.nth(i)).toHaveText(s);
  expect(await jumlah((await unduh(page)).isi)).toBe(2);
  await expect(baris(page)).toHaveCount(6);
  ok();
});

test('PDF bersandi: sandi salah lalu benar, hasil tanpa sandi, dan sandinya tidak tertinggal', async ({ page }) => {
  const ok = guard(page);
  await buka(page);
  await pilih(page, [f('kunci.pdf', kunci('aes-256')), f('b.pdf', polos('B'))]);
  const sandi = page.getByLabel('Sandi untuk membuka file ini');
  await expect(baris(page).nth(0)).toContainText('perlu sandi');
  await expect(utama(page)).toBeDisabled();
  await sandi.fill('keliru');
  await sandi.press('Enter');
  await expect(baris(page).nth(0)).toContainText('Sandinya belum cocok');
  await expect(sandi).toHaveValue('');
  await expect(sandi).toBeFocused();
  await sandi.fill('rahasia');
  await baris(page).nth(0).getByRole('button', { name: 'Buka' }).click();
  await expect(baris(page).nth(0)).toContainText('2 halaman, siap');
  await expect(sandi).toHaveCount(0);
  await expect(baris(page).nth(0).getByLabel('Halaman yang diambil')).toBeFocused();
  await expect(page.locator('.tb')).toContainText('Hasilnya tidak bersandi.');
  await proses(page);
  await expect(hasil(page)).toContainText('tanpa sandi');
  const { isi } = await unduh(page);
  expect(isi.toString('latin1')).not.toMatch(/\/Encrypt|rahasia/);
  expect((await bandingkan(page, [[polos('B'), []]], isi)).halaman).toBe(3);
  expect(await jejak(page) + await page.content()).not.toMatch(/rahasia(?! dagang)|keliru/);
  ok();
});

test('formulir dan tanda tangan digital diberi tahu sebelum digabung; isian yang bisa hilang ditolak', async ({ page }) => {
  await buka(page);
  await pilih(page, [f('isi.pdf', formulir({ ttd: true })), f('hilang.pdf', formulir({ tanpaTampilan: true }))]);
  await expect(baris(page).nth(0)).toContainText('Formulir isian: isinya tetap terlihat, tetapi tidak bisa diubah lagi di hasil.');
  await expect(baris(page).nth(0)).toContainText('Tanda tangan digital tidak berlaku lagi di hasil.');
  await expect(baris(page).nth(1).locator('.bad')).toContainText('cetak ke PDF');
});

test('melebihi 500 halaman dijelaskan sebelum digabung', async ({ page }) => {
  await buka(page);
  await pilih(page, [f('a.pdf', polos('A', 300)), f('b.pdf', polos('B', 201))]);
  await expect(page.locator('#gb-kurang')).toContainText('Totalnya 501 halaman, padahal batasnya 500.');
  await expect(utama(page)).toBeDisabled();
  await page.getByLabel('Halaman yang diambil').nth(1).fill('1-200');
  await expect(utama(page)).toBeEnabled();
});

test('Bagikan hanya bila perangkat mendukung', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __bagi: string[] };
    w.__bagi = [];
    Object.assign(navigator, { canShare: () => true, share: async (d: ShareData) => { w.__bagi.push(d.files![0].name + ' ' + d.files![0].type); } });
  });
  await buka(page);
  await proses(page, [f('a.pdf', polos('A')), f('b.png', png({ w: 9, h: 9, titik: sudut(9, 9) }))]);
  await hasil(page).getByRole('button', { name: 'Bagikan' }).click();
  expect(await page.evaluate(() => (window as unknown as { __bagi: string[] }).__bagi)).toEqual(['gabungan.pdf application/pdf']);
});

test('tanpa OffscreenCanvas: hasil sama, tanpa Worker', async ({ page }) => {
  await page.addInitScript(() => { delete (window as { OffscreenCanvas?: unknown }).OffscreenCanvas; });
  await buka(page);
  await proses(page, [f('a.pdf', polos('A', 2)), f('b.jpg', ijazah())]);
  expect(await jumlah((await unduh(page)).isi)).toBe(3);
  expect(page.workers()).toHaveLength(0);
});

/* ---------- batal, memori, dan daftar yang bertahan ---------- */

test('Batal: tanpa hasil sebagian, daftar tetap ada, dan bisa dijalankan lagi', async ({ page }) => {
  await tahanWorker(page);
  await buka(page);
  await pilih(page, [f('a.pdf', polos('A')), f('b.pdf', polos('B'))]);
  await utama(page).click();
  const batal = page.getByRole('button', { name: 'Batal' });
  await expect(batal).toBeFocused();
  await batal.click();
  await expect(page.locator('#toasts')).toContainText('Dibatalkan');
  await expect(hasil(page)).toHaveCount(0);
  await expect(baris(page)).toHaveCount(2);
  await expect(utama(page)).toBeFocused();
  expect(page.workers()).toHaveLength(0);
  await lepaskan(page);
  await proses(page);
  await expect(hasil(page)).toContainText('2 halaman');
});

test('memori habis: pesan jelas dan daftar tetap ada', async ({ page }) => {
  await tahanWorker(page);
  await buka(page);
  await pilih(page, [f('a.pdf', polos('A')), f('b.pdf', polos('B'))]);
  await utama(page).click();
  await expect(page.locator('.bk-p')).toBeVisible();
  // Worker yang mati sebelum siap berarti gagal dimuat, bukan kehabisan memori
  await page.waitForFunction(() => { const w = window as unknown as { __pekerja: Worker[]; __siap?: Worker }; return !!w.__siap && w.__siap === w.__pekerja.at(-1); });
  await page.evaluate(() => { (window as unknown as { __pekerja: Worker[] }).__pekerja.at(-1)!.dispatchEvent(new ErrorEvent('error', { cancelable: true })); });
  await expect(page.getByRole('alert').filter({ hasText: 'Perangkat' })).toHaveText('Perangkat kehabisan memori. Kurangi jumlah file.');
  await expect(baris(page)).toHaveCount(2);
});

test('Hapus semua bisa diurungkan, daftar dan pilihan halaman bertahan saat berpindah halaman, dan muat ulang mengosongkannya', async ({ page }) => {
  const ok = guard(page);
  await buka(page);
  await pilih(page, [f('a.pdf', polos('A', 3)), f('b.pdf', polos('B'))]);
  await page.getByLabel('Halaman yang diambil').fill('2-3');
  await page.locator('.crumb').getByRole('link', { name: 'Tools' }).click();
  await expect(page).toHaveURL(at('/tools/'));
  await page.locator('#tgrid').getByRole('link', { name: /Gabung PDF/ }).click();
  await expect(baris(page)).toHaveCount(2);
  await expect(page.getByLabel('Halaman yang diambil')).toHaveValue('2-3');
  await expect(page.locator('.gb-t')).toContainText('Total 3 halaman');
  await page.getByRole('button', { name: 'Hapus semua' }).click();
  await expect(baris(page)).toHaveCount(0);
  await page.locator('#toasts').getByRole('button', { name: 'Urungkan' }).click();
  expect(await nama(page)).toEqual(['a.pdf', 'b.pdf']);
  await expect(utama(page)).toBeEnabled();
  await page.reload();
  await page.waitForLoadState('networkidle');
  await expect(baris(page)).toHaveCount(0);
  await expect(utama(page)).toBeDisabled();
  ok();
});

test('Urungkan ditutup saat halamannya ditinggalkan; daftar yang tersisa tetap ada saat dibuka lagi', async ({ page }) => {
  await buka(page);
  await pilih(page, [f('a.pdf', polos('A')), f('b.pdf', polos('B'))]);
  await page.getByRole('button', { name: 'Hapus a.pdf' }).click();
  await page.locator('.crumb').getByRole('link', { name: 'Tools' }).click();
  await expect(page).toHaveURL(at('/tools/'));
  await expect(page.locator('#toasts .toast')).toHaveCount(0, { timeout: 1500 }); // jauh sebelum waktunya habis (7 detik)
  await page.locator('#tgrid').getByRole('link', { name: /Gabung PDF/ }).click();
  await expect(baris(page).locator('b')).toHaveText(['b.pdf']);
  await expect(page.locator('#toasts .toast')).toHaveCount(0);
});

/* ---------- sambungan dari dokumen ---------- */

const dialog = (page: Page) => page.locator('#ddone');
const unduhDokumen = async (page: Page) => {
  const [d] = await Promise.all([page.waitForEvent('download'), (async () => {
    await page.locator('.etop, .mbar').getByRole('button', { name: 'Unduh PDF' }).filter({ visible: true }).click();
    await keepSample(page);
  })()]);
  await expect(dialog(page)).toBeVisible();
  return { nama: d.suggestedFilename(), isi: readFileSync(await d.path()) };
};
const keGabung = async (page: Page) => {
  await dialog(page).getByRole('button', { name: 'Gabung dengan PDF Lain' }).click();
  await expect(page).toHaveURL(at(URL_G));
};

test('alur lamaran: CV, gabung, surat lamaran, gabung, tambah ijazah, ubah urutan, lalu unduh', async ({ page }) => {
  const ok = guard(page);
  await openEditor(page, 'cv');
  const cv = await unduhDokumen(page);
  await keGabung(page);
  await expect(baris(page)).toHaveCount(1);
  await expect(baris(page)).toContainText('Masih memuat data contoh.');
  await page.locator('.tb').getByRole('link', { name: 'surat lamaran' }).click();
  await expect(page).toHaveURL(at(`/buat/${LAMARAN}/`));
  await expect(page.locator('#form')).toBeVisible();
  const surat = await unduhDokumen(page);
  await keGabung(page);
  await expect(baris(page)).toHaveCount(2);
  expect(await nama(page)).toEqual([cv.nama, surat.nama]);
  await pilih(page, [f('ijazah.jpg', ijazah())]);
  await page.getByRole('button', { name: `Naik: ${surat.nama}` }).click();
  expect(await nama(page)).toEqual([surat.nama, cv.nama, 'ijazah.jpg']);
  await proses(page);
  const { isi } = await unduh(page), hal = async (b: Buffer) => Array.from({ length: await jumlah(b) }, (_, i) => i + 1);
  const b = await bandingkan(page, [[surat.isi, await hal(surat.isi)], [cv.isi, await hal(cv.isi)]], isi);
  expect(b.halaman).toBe(b.L.length + 1);
  for (const h of b.L) expect([h.sama, h.teks, h.selisih <= 2]).toEqual([true, h.asal, true]);
  ok();
});

test('dokumen yang sama tidak masuk dua kali, juga sesudah diunduh ulang; yang sudah dihapus bisa masuk lagi', async ({ page }) => {
  await openEditor(page, 'cv');
  await unduhDokumen(page);
  await keGabung(page);
  await expect(baris(page)).toHaveCount(1);
  await page.locator('.tb').getByRole('link', { name: 'membuat CV' }).click();
  await expect(page.locator('#form')).toBeVisible();
  await unduhDokumen(page);
  await keGabung(page);
  await expect(page.locator('#toasts')).toContainText('sudah ada di daftar');
  await expect(baris(page)).toHaveCount(1);
  await page.getByRole('button', { name: /^Hapus CV|^Hapus cv/ }).click();
  await expect(baris(page)).toHaveCount(0);
  await page.locator('.tb').getByRole('link', { name: 'membuat CV' }).click();
  await expect(page.locator('#form')).toBeVisible();
  await unduhDokumen(page);
  await keGabung(page);
  await expect(baris(page)).toHaveCount(1);
});

test('dialog sukses: tombol gabung hanya untuk PDF, dan semua tindakan lama tetap ada', async ({ page }) => {
  await openEditor(page, 'cv');
  await unduhDokumen(page);
  await expect(dialog(page).locator('.ac button')).toHaveText(['Unduh Ulang', 'Edit Dokumen', 'Buat Dokumen Baru', 'Gabung dengan PDF Lain']);
  await expect(dialog(page).locator('.chips button').first()).toBeVisible();
  const [ulang] = await Promise.all([page.waitForEvent('download'), dialog(page).getByRole('button', { name: 'Unduh Ulang' }).click()]);
  expect(ulang.suggestedFilename()).toMatch(/\.pdf$/);
  await dialog(page).getByRole('button', { name: 'Edit Dokumen' }).click();
  await expect(dialog(page)).toHaveCount(0);
  await page.locator('.etop').getByRole('button', { name: 'Pilihan format unduhan' }).click();
  await Promise.all([page.waitForEvent('download'), (async () => { await page.getByRole('menuitem', { name: /JPG/ }).first().click(); await keepSample(page); })()]);
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page).getByRole('button', { name: 'Gabung dengan PDF Lain' })).toHaveCount(0);
});

for (const tinggi of [844, 664])
  test(`pesan Urungkan tidak menutupi tombol dialog sukses di 390 x ${tinggi}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: tinggi });
    await openEditor(page, 'cv');
    await page.getByRole('button', { name: 'Atur Ulang Formulir' }).click();
    await page.getByRole('button', { name: 'Isi Data Contoh' }).click();
    const pesan = page.locator('#toasts .toast', { has: page.getByRole('button', { name: 'Urungkan' }) });
    await expect(pesan).toBeVisible();
    await unduhDokumen(page);
    await expect(pesan).toBeVisible();
    await dialog(page).evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));
    const t = (await pesan.boundingBox())!;
    for (const b of await dialog(page).getByRole('button').all()) {
      const k = (await b.boundingBox())!, kena = k.x < t.x + t.width && t.x < k.x + k.width && k.y < t.y + t.height && t.y < k.y + k.height;
      expect(kena, await b.innerText() || 'Tutup').toBe(false);
    }
    await pesan.getByRole('button', { name: 'Urungkan' }).click();
    await expect(pesan).toHaveCount(0);
  });

test('draf yang belum disimpan tetap ada sesudah pergi ke Gabung PDF dan kembali', async ({ page }) => {
  await openEditor(page, 'cv');
  await page.locator('#f-name').fill('Nama Percobaan');
  await unduhDokumen(page);
  await keGabung(page);
  await expect(baris(page)).toHaveCount(1);
  await page.locator('.tb').getByRole('link', { name: 'membuat CV' }).click();
  await expect(page.locator('#f-name')).toHaveValue('Nama Percobaan');
});

/* ---------- akses ---------- */

test('keyboard: memilih, membuka sandi, mengurutkan, menggabung, dan mengunduh tanpa tetikus', async ({ page, browserName }) => {
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'; // Safari melewati tombol dengan Tab biasa
  const ke = async (t: ReturnType<Page['locator']>) => {
    for (let i = 0; i < 30 && !(await t.evaluate((e) => e === document.activeElement)); i++) await page.keyboard.press(tab);
    await expect(t).toBeFocused();
  };
  await buka(page);
  await page.locator('#gb-file').focus();
  const pemilih = await pemilihFile(page, () => page.keyboard.press(browserName === 'webkit' ? 'Space' : 'Enter'));
  await pemilih.setFiles([f('a.pdf', kunci('aes-128')), f('b.pdf', polos('B', 2))]);
  const sandi = page.getByLabel('Sandi untuk membuka file ini');
  await expect(sandi).toBeVisible();
  await ke(sandi);
  await page.keyboard.type('rahasia');
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Halaman yang diambil').first()).toBeFocused();
  await page.keyboard.type('2');
  await page.locator('#gb-file').focus();
  await ke(page.getByRole('button', { name: 'Turun: a.pdf' }));
  await page.keyboard.press('Enter');
  expect(await nama(page)).toEqual(['b.pdf', 'a.pdf']);
  await expect(utama(page)).toBeEnabled();
  await ke(utama(page));
  await page.keyboard.press('Enter');
  await expect(hasil(page).getByRole('heading')).toBeFocused();
  await ke(hasil(page).getByRole('button', { name: 'Unduh PDF' }));
  const [d] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]);
  expect(await jumlah(readFileSync(await d.path()))).toBe(3);
});

const CAMPURAN = () => [f('n'.repeat(120) + '.pdf', polos('A', 3)), f('kunci.pdf', kunci('rc4-128')), f('rusak.pdf', Buffer.from('%PDF-1.7')), f('isi.pdf', formulir({ ttd: true })), f('b.jpg', ijazah())];

for (const w of [360, 390, 768, 1440])
  test(`tata letak ${w}px: target sentuh minimal 44 px dan tanpa gulir samping`, async ({ browser, browserName }) => {
    const c = await browser.newContext({ viewport: { width: w, height: 844 }, ...(w < 1000 && browserName !== 'firefox' ? { hasTouch: true, isMobile: true } : {}) });
    const page = await c.newPage();
    await buka(page);
    await proses(page, CAMPURAN());
    const kecil = await page.locator('.tb :is(button,input,label.btn)').evaluateAll((L) => L.filter((e) => e.checkVisibility() && !e.matches('[type=file]')).map((e) => {
      const r = e.getBoundingClientRect();
      return [e.textContent || e.id, Math.round(r.width), Math.round(r.height)] as const;
    }).filter(([, a, b]) => a < 44 || b < 44));
    expect(kecil).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
    await c.close();
  });

for (const w of [390, 1440])
  test(`axe WCAG 2.2 AA: daftar, sandi, rentang salah, progres, dan hasil (${w}px)`, async ({ page }) => {
    await tahanWorker(page);
    await page.setViewportSize({ width: w, height: 900 });
    await buka(page);
    const cek = async (apa: string) => {
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(r.violations.map((v) => `${apa} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    };
    await pilih(page, CAMPURAN());
    const sandi = page.getByLabel('Sandi untuk membuka file ini');
    await sandi.fill('keliru');
    await sandi.press('Enter');
    await expect(baris(page).nth(1)).toContainText('Sandinya belum cocok');
    await page.getByLabel('Halaman yang diambil').fill('9');
    await expect(baris(page).nth(0)).toContainText('Halaman 9 tidak ada');
    await cek('daftar');
    await page.getByLabel('Halaman yang diambil').fill('');
    await utama(page).click();
    await expect(page.locator('.bk-p')).toBeVisible();
    await cek('progres');
    await page.getByRole('button', { name: 'Batal' }).click();
    await lepaskan(page);
    await proses(page);
    await cek('hasil');
  });

test.describe('tanpa JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('judul, tombol pilih file, pesan, dan panduan terlihat', async ({ page }) => {
    await page.goto(at(URL_G));
    await expect(page.locator('h1')).toHaveText('Gabung PDF');
    await expect(page.locator('.bk-z label')).toBeVisible();
    await expect(page.locator('noscript .nojs')).toBeVisible();
    await expect(page.locator('.guide ol li')).toHaveCount(4);
  });
});

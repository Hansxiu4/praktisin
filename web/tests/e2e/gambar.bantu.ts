/* Pembantu uji E2E tool gambar (gambar, heic, dng, kompres). */
import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';
import { jpg, png, sudut, type OpsiJpg } from '../contoh/gambar';
import { at } from './helpers';

export type F = { name: string; mimeType: string; buffer: Buffer };
export const f = (name: string, buffer: Buffer): F => ({ name, buffer, mimeType: name.endsWith('.png') ? 'image/png' : 'image/jpeg' });
/** Foto contoh kecil: empat sudut dengan warna berbeda. */
export const W = 40, H = 24, warna = sudut(W, H);
export const foto = (o: Partial<OpsiJpg> = {}) => jpg({ w: W, h: H, warna, ...o });
export const gambarPng = (w = W, h = H) => png({ w, h, titik: sudut(w, h) });

export const buka = async (page: Page, url: string) => { await page.goto(at(url)); await page.waitForLoadState('networkidle'); };
export const pilih = (page: Page, L: F[]) => page.locator('.tb input[type=file]').setInputFiles(L);
export const baris = (page: Page) => page.locator('.bk-h + .bk-l > li');
export const hasil = (page: Page) => page.locator('.bk-r');
export const utama = (page: Page) => page.locator('.tb > .tb-act .btn.pri');
/** Pilih file, tunggu pemeriksaan selesai, jalankan, dan tunggu panel hasil. */
export const proses = async (page: Page, L?: F[]) => {
  if (L) await pilih(page, L);
  await expect(utama(page)).toBeEnabled();
  await utama(page).click();
  await expect(hasil(page)).toBeVisible();
};
export const unduh = async (page: Page, nama: string | RegExp) => {
  const [d] = await Promise.all([page.waitForEvent('download'), hasil(page).getByRole('button', { name: nama }).click()]);
  return { nama: d.suggestedFilename(), isi: readFileSync(await d.path()) };
};

/** Piksel RGBA seperti yang ditampilkan browser. */
export const piksel = async (page: Page, b: Buffer, p3 = false) => {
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
export const selisih = (a: Buffer, b: Buffer) => {
  expect(a.length).toBe(b.length);
  let maks = 0, jumlah = 0;
  for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); jumlah += d; if (d > maks) maks = d; }
  return { maks, rata: jumlah / (a.length * 0.75) };
};
/** PNG dari gambar yang digambar di canvas halaman uji. */
export const gambar = async (page: Page, apa: 'foto' | 'teks' | 'garis', w = 1200, h = 900) => Buffer.from(await page.evaluate(async ([apa, w, h]) => {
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

export const jejak = (page: Page) => page.evaluate(async () => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie, history.state, location.href, (await indexedDB.databases()).map((d) => d.name)]));
export const tanpaOffscreen = (page: Page) => page.addInitScript(() => { delete (window as { OffscreenCanvas?: unknown }).OffscreenCanvas; });

/** Tahan perintah berat di pintu Worker agar uji tidak bergantung pada kecepatan mesin. */
export const tahanWorker = (page: Page) => page.addInitScript(() => {
  const w = window as unknown as { __tahan: boolean; __henti: number; __pekerja: Worker[] };
  w.__tahan = true;
  w.__henti = 0;
  w.__pekerja = [];
  const kirim = Worker.prototype.postMessage, henti = Worker.prototype.terminate;
  Worker.prototype.postMessage = function (this: Worker, m: { p: { apa: string } }) {
    if (!w.__pekerja.includes(this)) w.__pekerja.push(this);
    if (m.p.apa === 'periksa' || m.p.apa === 'lihat' || !w.__tahan) kirim.call(this, m);
  } as typeof kirim;
  Worker.prototype.terminate = function () { w.__henti++; henti.call(this); };
});

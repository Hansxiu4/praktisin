import { deflateSync } from 'node:zlib';
import { expect, type FileChooser, type Page } from '@playwright/test';

/** Subpath situs saat diuji (sama dengan NEXT_PUBLIC_BASE_PATH saat build), mis. /praktisin. */
export const BASE = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/+$/, '');
/** Jalur situs (diawali /) menjadi URL di bawah subpath. */
export const at = (p: string) => BASE + p;
/** Alamat situs yang tertanam saat build (NEXT_PUBLIC_SITE_URL, atau bawaan lib/site.ts). */
export const SITE = (process.env.NEXT_PUBLIC_SITE_URL || (process.env.E2E_URL ? process.env.E2E_URL.replace(/\/+$/, '') + BASE : 'http://localhost:3000')).replace(/\/+$/, '');

export const PAGES = ['/', '/dokumen/', '/dokumen/bisnis/', '/dokumen/pekerjaan/', '/dokumen/pendidikan/', '/dokumen/administrasi/', '/template/', '/tentang/', '/privasi/', '/syarat/', '/cookie/', '/draf/', '/tools/'];
export const SLUGS = ['invoice', 'kuitansi', 'surat-penawaran', 'surat-jalan', 'nota-penjualan', 'cv', 'surat-lamaran-kerja', 'sertifikat', 'surat-resmi'];
/** Tools di /tools/<slug>/. */
export const TOOL_SLUGS = ['gabung-pdf', 'gambar-ke-pdf', 'kompres-gambar', 'heic-ke-jpg', 'png-ke-jpg', 'qr-code', 'jpg-ke-png', 'link-whatsapp', 'terbilang-rupiah', 'sertifikat-massal', 'ubah-ukuran-gambar', 'pas-foto', 'atur-pdf', 'pdf-ke-gambar', 'kompres-pdf', 'nomor-watermark-pdf', 'kunci-pdf', 'dng-ke-jpg', 'kompres-video', 'potong-video', 'ambil-audio', 'zip'];
export const TOOL_PAGES = TOOL_SLUGS.map((s) => `/tools/${s}/`);

/** Host situs yang diuji: localhost, atau host dari E2E_URL saat menguji situs live (playwright.live.config.ts). */
const HOSTS = ['localhost', '127.0.0.1', ...(process.env.E2E_URL ? [new URL(process.env.E2E_URL).hostname] : [])];

/** Gagalkan uji bila ada galat JavaScript, permintaan ke domain lain, atau pengiriman data (POST, PUT, sendBeacon)
    ke mana pun, termasuk ke asal sendiri. */
export const guard = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (!['GET', 'HEAD'].includes(r.method())) errors.push(`Pengiriman data: ${r.method()} ${r.url()}`);
    if (!HOSTS.includes(u.hostname) && !u.protocol.startsWith('data') && !u.protocol.startsWith('blob')) errors.push('Permintaan pihak ketiga: ' + r.url());
  });
  /* sendBeacon tidak selalu terlihat sebagai permintaan, jadi dicatat dari pemanggilnya */
  void page.addInitScript(() => {
    const send = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = (u, d) => { console.error('Pengiriman data: sendBeacon ' + u); return send(u, d); };
  });
  return () => expect(errors, errors.join('\n')).toEqual([]);
};

/** Buka editor dan tunggu sampai siap (setelah hidrasi). */
export const openEditor = async (page: Page, slug: string) => {
  await page.goto(at(`/buat/${slug}/`));
  await expect(page.locator('#form')).toBeVisible();
  await expect(page.locator('#pgs .sheet').first()).toBeAttached();
};

export const pagesCount = (page: Page) => page.locator('#pgs .sheet').count();

/** PNG sah berukuran w x h, satu warna (untuk uji unggah). */
export const png = (w = 40, h = 20, rgb = [79, 70, 229]) => {
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t: string, d: Buffer) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.set(rgb, y * (w * 3 + 1) + 1 + x * 3);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
};

/** Pastikan peringatan data contoh MUNCUL (uji gagal bila tidak), lalu tekan Tetap Unduh atau Tetap Bagikan. */
export const keepSample = async (page: Page, label: 'Tetap Unduh' | 'Tetap Bagikan' = 'Tetap Unduh') => {
  const d = page.locator('#dask');
  await expect(d).toBeVisible();
  await expect(d.getByRole('heading', { name: 'Masih ada data contoh' })).toBeVisible();
  await d.getByRole('button', { name: label, exact: true }).click();
  await expect(d).toHaveCount(0);
};

/** Draf tersimpan di IndexedDB (basis data "praktisin", store "drafts"), tanpa membuat basis data bila belum ada. */
export type DraftRow = { id: string; doc: string; name: string; createdAt: number; updatedAt: number; state: { data: Record<string, unknown> } & Record<string, unknown> };
export const savedDrafts = (page: Page): Promise<DraftRow[]> => page.evaluate(() => new Promise<DraftRow[]>((ok, no) => {
  const r = indexedDB.open('praktisin');
  r.onupgradeneeded = () => r.transaction!.abort();
  r.onerror = () => ok([]);
  r.onsuccess = () => {
    const db = r.result;
    const q = db.transaction('drafts').objectStore('drafts').getAll();
    q.onsuccess = () => { db.close(); ok(q.result); };
    q.onerror = () => no(q.error);
  };
}));

/** Pemilih file yang dibuka oleh `buka`, mis. menekan tombol di keyboard. Playwright menyalakan pencegatannya tanpa menunggu,
    sehingga tombol yang langsung ditekan bisa mendahuluinya di mesin lambat. Karena itu pencegatan dicoba dulu dengan kolom
    percobaan di luar halaman sampai terbukti aktif. */
export const pemilihFile = async (page: Page, buka: () => Promise<unknown>): Promise<FileChooser> => {
  const asli: FileChooser[] = [];
  let aktif = false;
  const terima = async (c: FileChooser) => { if (await c.element().evaluate((e) => e.isConnected)) asli.push(c); else aktif = true; };
  page.on('filechooser', terima);
  await expect.poll(async () => {
    await page.evaluate(() => { const i = document.createElement('input'); i.type = 'file'; i.click(); });
    return aktif;
  }, { message: 'pencegatan pemilih file aktif' }).toBe(true);
  await buka();
  await expect.poll(() => asli.length, { message: 'pemilih file terbuka' }).toBe(1);
  page.off('filechooser', terima);
  return asli[0];
};

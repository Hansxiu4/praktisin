import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { expect, test, type Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { jpegInfo, pngDpi, pngSize } from '../../src/lib/export/bytes';
import { at, guard, keepSample, openEditor, pagesCount, SLUGS } from './helpers';

test.beforeEach(({ page }) => { page.on('dialog', (d) => void d.accept()); });

const req = createRequire(__filename);
const PDFJS = readFileSync(req.resolve('pdfjs-dist/build/pdf.min.mjs'), 'utf8');
const PDFJS_WORKER = readFileSync(req.resolve('pdfjs-dist/build/pdf.worker.min.mjs'), 'utf8');

const download = async (page: Page, trigger: () => Promise<void>) => {
  const [dl] = await Promise.all([page.waitForEvent('download'), trigger()]);
  return { name: dl.suggestedFilename(), buf: readFileSync((await dl.path())!) };
};
const menu = (page: Page, where = '.etop') => page.locator(where).getByRole('button', { name: 'Pilihan format unduhan' });
const pick = async (page: Page, item: RegExp, where = '.etop') => {
  await menu(page, where).click();
  await page.getByRole('menuitem', { name: item }).click();
};
const PNG150 = /PNG Standar \(150 dpi\)/;
const PNG300 = /PNG Tinggi \(300 dpi\)/;
const JPG = /^JPG — ukuran kecil/;
const viewBox = async (page: Page) => {
  const v = (await page.locator('#pgs .sheet svg').first().getAttribute('viewBox'))!.split(' ').map(Number);
  return { W: v[2], H: v[3] };
};
const px = (pt: number, dpi: number) => Math.round((pt / 72) * dpi);
const imgSize = (b: Buffer) => (b[0] === 0x89 ? pngSize(b) : jpegInfo(b)!);
/** Gambar per halaman: satu berkas, atau isi ZIP bila lebih dari satu halaman. */
const images = (f: { name: string; buf: Buffer }) =>
  f.name.endsWith('.zip') ? Object.entries(unzipSync(new Uint8Array(f.buf))).map(([name, b]) => ({ name, buf: Buffer.from(b) })) : [f];

for (const slug of SLUGS)
  test(`unduh PNG dan JPG: ${slug}`, async ({ page }) => {
    const ok = guard(page);
    await openEditor(page, slug);
    const { W, H } = await viewBox(page);
    const n = await pagesCount(page);
    for (const [item, ext, dpi] of [[PNG150, 'png', 150], [JPG, 'jpg', 150]] as const) {
      const f = await download(page, async () => { await pick(page, item); await keepSample(page); });
      const list = images(f);
      expect(list).toHaveLength(n);
      if (n > 1) {
        expect(f.name).toMatch(/\.zip$/);
        expect(list.map((x) => x.name)).toEqual(list.map((_, i) => expect.stringMatching(new RegExp(` - Halaman ${String(i + 1).padStart(2, '0')}\\.${ext}$`))));
      } else expect(f.name).toMatch(new RegExp(`\\.${ext}$`));
      for (const x of list) {
        expect(imgSize(x.buf), x.name).toMatchObject({ w: px(W, dpi), h: px(H, dpi) });
        if (ext === 'png') expect(pngDpi(x.buf)).toBe(dpi);
        else expect(jpegInfo(x.buf)).toMatchObject({ comps: 3, dpi });
      }
      const dlg = page.locator('#ddone');
      await expect(dlg).toContainText('Dokumen berhasil dibuat!');
      await expect(dlg).toContainText(f.name);
      await expect(dlg.locator('#dn-meta')).toContainText(`${ext.toUpperCase()} ${dpi} dpi`);
      await expect(dlg.locator('#dn-meta')).toContainText(f.buf.length < 1e6 ? `${Math.max(1, Math.round(f.buf.length / 1024))} KB` : 'MB');
      await expect(dlg.locator('#dn-meta')).toContainText(`${n} halaman`);
      if (n > 1) await expect(dlg.locator('#dn-meta')).toContainText(`ZIP berisi ${n} gambar`);
      const again = await download(page, () => dlg.getByRole('button', { name: 'Unduh Ulang' }).click());
      expect(again.name).toBe(f.name);
      expect(again.buf.equals(f.buf)).toBe(true);
      await dlg.getByRole('button', { name: 'Tutup' }).click();
    }
    ok();
  });

test('PNG 300 dpi: A4 dan struk 80 mm dengan tinggi aktual', async ({ page }) => {
  const ok = guard(page);
  await openEditor(page, 'invoice');
  const a4 = await download(page, async () => { await pick(page, PNG300); await keepSample(page); });
  expect(pngSize(a4.buf)).toEqual({ w: 2480, h: 3508 });
  expect(pngDpi(a4.buf)).toBe(300);
  await page.goto(at('/buat/nota-penjualan/'));
  await page.locator('#sh-look').click();
  await page.locator('#f-paper').selectOption('80');
  const { W, H } = await viewBox(page);
  expect(W).toBeCloseTo(226.77, 1);
  expect(H).toBeLessThan(4000);
  const st = await download(page, async () => { await pick(page, PNG300); await keepSample(page); });
  const sz = pngSize(st.buf);
  expect(sz.w).toBe(px(W, 300));
  // viewBox pratinjau dibulatkan 2 desimal, jadi tinggi boleh selisih 1 piksel
  expect(Math.abs(sz.h - px(H, 300))).toBeLessThanOrEqual(1);
  expect(sz.h).toBeLessThan(px(841.89, 300));
  ok();
});

/** Render halaman 1 PDF dengan pdf.js, rasterisasi SVG pratinjau tanpa font tersisip (font cadangan),
    lalu bandingkan keduanya dengan gambar unduhan. Berjalan di tab terpisah agar tab editor tetap bersih.
    disableFontFace: huruf acuan digambar dari garis luarnya di PDF, bukan lewat font sistem, sehingga acuan tidak ikut
    terkena hinting font di Linux. */
const compare = async (page: Page, pdf: Buffer, png: Buffer, svg: string) => {
  const p2 = await page.context().newPage();
  await p2.goto(at('/robots.txt'));
  const r = await p2.evaluate(async ({ pdf, png, svg, lib, worker }) => {
    const blobUrl = (s: string) => URL.createObjectURL(new Blob([s], { type: 'text/javascript' }));
    const pdfjs = await import(/* @vite-ignore */ blobUrl(lib));
    pdfjs.GlobalWorkerOptions.workerSrc = blobUrl(worker);
    const bytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const ours = await createImageBitmap(new Blob([bytes(png)], { type: 'image/png' }));
    const { width: w, height: h } = ours;
    const canvas = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); return { c, g }; };
    const gray = (g: CanvasRenderingContext2D) => { const d = g.getImageData(0, 0, w, h).data; const o = new Float32Array(w * h); for (let i = 0; i < o.length; i++) o[i] = (d[i * 4] * 299 + d[i * 4 + 1] * 587 + d[i * 4 + 2] * 114) / 1000; return o; };
    const a = canvas(); a.g.drawImage(ours, 0, 0);
    const doc = await pdfjs.getDocument({ data: bytes(pdf), isEvalSupported: false, disableFontFace: true }).promise;
    const pg = await doc.getPage(1);
    const vp0 = pg.getViewport({ scale: 1 });
    const b = canvas();
    await pg.render({ canvas: b.c, canvasContext: b.g, viewport: pg.getViewport({ scale: w / vp0.width }) }).promise;
    const fb = canvas();
    const url = URL.createObjectURL(new Blob([svg.replace('<svg ', `<svg width="${w}" height="${h}" `)], { type: 'image/svg+xml' }));
    const im = new Image(); im.src = url; await im.decode(); fb.g.drawImage(im, 0, 0, w, h);
    const A = gray(a.g), B = gray(b.g), F = gray(fb.g);
    const diff = (x: Float32Array, y: Float32Array) => { let n = 0; for (let i = 0; i < x.length; i++) if (Math.abs(x[i] - y[i]) > 64) n++; return n / x.length; };
    return { ours: diff(A, B), fallback: diff(F, B), ink: B.filter((v) => v < 128).length / B.length };
  }, { pdf: pdf.toString('base64'), png: png.toString('base64'), svg, lib: PDFJS, worker: PDFJS_WORKER });
  await p2.close();
  return r;
};

for (const slug of ['invoice', 'sertifikat', 'cv'])
  test(`gambar halaman 1 sama dengan PDF dan memakai font dokumen: ${slug}`, async ({ page }) => {
    await openEditor(page, slug);
    const pdf = await download(page, async () => { await page.locator('.etop').getByRole('button', { name: 'Unduh PDF' }).click(); await keepSample(page); });
    await page.locator('#ddone').getByRole('button', { name: 'Tutup' }).click();
    const img = await download(page, async () => { await pick(page, PNG150); await keepSample(page); });
    const first = images(img)[0].buf;
    const svg = await page.locator('#pgs .sheet').first().innerHTML();
    const r = await compare(page, pdf.buf, first, svg);
    console.log(slug, JSON.stringify(r));
    expect(r.ink).toBeGreaterThan(0.005); // halaman memang berisi teks
    expect(r.ours).toBeLessThan(0.01);
    expect(r.ours).toBeLessThan(r.fallback / 3);
  });

test('invoice 42 item: ZIP berisi gambar sebanyak halaman PDF', async ({ page }) => {
  await page.goto(at('/'));
  await page.evaluate(() => {
    const items = Array.from({ length: 42 }, (_, i) => ({ name: `Barang nomor ${i + 1}`, desc: i % 3 ? '' : 'Keterangan panjang untuk barang ini agar baris membungkus ke baris berikutnya dengan rapi', qty: (i % 4) + 1, unit: 'pcs', price: 15000 * (i + 1) }));
    localStorage.setItem('praktisin.draf.invoice', JSON.stringify({ v: 1, tpl: 'minimal', accent: null, font: null, logoSize: 44, paper: 'A4', show: {}, sample: false, data: { no: 'INV-0042', date: '2027-01-15', due: '2027-01-29', biz: 'Toko Uji', custCo: 'PT Uji', items, cur: 'IDR' } }));
  });
  await openEditor(page, 'invoice');
  const pdf = await download(page, () => page.locator('.etop').getByRole('button', { name: 'Unduh PDF' }).click());
  const n = (pdf.buf.toString('latin1').match(/\/Type \/Page\b/g) || []).length;
  expect(n).toBeGreaterThan(1);
  await page.locator('#ddone').getByRole('button', { name: 'Tutup' }).click();
  for (const [item, ext] of [[JPG, 'jpg'], [PNG150, 'png']] as const) {
    const z = await download(page, () => pick(page, item));
    expect(z.name).toBe(`Invoice INV-0042 (${ext.toUpperCase()}).zip`);
    const files = images(z);
    expect(files).toHaveLength(n);
    expect(files.map((f) => f.name)).toContain(`Invoice INV-0042 - Halaman ${String(n).padStart(2, '0')}.${ext}`);
    await expect(page.locator('#dn-meta')).toContainText(`ZIP berisi ${n} gambar ${ext.toUpperCase()} 150 dpi`);
    await expect(page.locator('#dn-meta')).toContainText(`${n} halaman`);
    await page.locator('#ddone').getByRole('button', { name: 'Tutup' }).click();
  }
});

test('draf lama dengan font lora terbuka sebagai Praktisin Serif, dan PDF memakai nama font baru', async ({ page }) => {
  const ok = guard(page);
  await page.goto(at('/'));
  await page.evaluate(() => {
    const items = [{ name: 'Jasa desain', desc: '', qty: 1, unit: 'paket', price: 500000 }];
    localStorage.setItem('praktisin.draf.invoice', JSON.stringify({ v: 1, tpl: 'minimal', accent: null, font: 'lora', logoSize: 44, paper: 'A4', show: {}, sample: false, data: { no: 'INV-LAMA', date: '2027-01-15', due: '2027-01-29', biz: 'Toko Uji', custCo: 'PT Uji', items, cur: 'IDR' } }));
  });
  await openEditor(page, 'invoice');
  await expect(page.locator('#f-no')).toHaveValue('INV-LAMA');
  await page.locator('#sh-look').click();
  const look = page.locator('#sb-look');
  await expect(look.getByRole('button', { name: 'Praktisin Serif' })).toHaveAttribute('aria-pressed', 'true');
  await expect(look.getByRole('button', { name: /Lora|Playfair/ })).toHaveCount(0);
  expect(await page.locator('#pgs').innerHTML()).toContain('doc-lora');
  const { buf } = await download(page, () => page.locator('.etop').getByRole('button', { name: 'Unduh PDF' }).click());
  const pdf = buf.toString('latin1');
  expect(pdf).toContain('/BaseFont /PraktisinSerif');
  expect(pdf).not.toMatch(/\/(lora|playfair|Lora|Playfair)\b/);
  ok();
});

test('JPG tidak punya area transparan: latar putih penuh', async ({ page }) => {
  await openEditor(page, 'kuitansi');
  const f = await download(page, async () => { await pick(page, JPG); await keepSample(page); });
  expect(jpegInfo(f.buf)!.comps).toBe(3);
  const r = await page.evaluate(async (b64) => {
    const bmp = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: 'image/jpeg' }));
    const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
    const g = c.getContext('2d')!; g.drawImage(bmp, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let alpha = 255, dark = 0;
    for (let i = 3; i < d.length; i += 4) alpha = Math.min(alpha, d[i]);
    // pinggiran halaman (margin) harus putih, bukan hitam seperti hasil alfa yang diratakan
    const edge = [[2, 2], [c.width - 3, 2], [2, c.height - 3], [c.width - 3, c.height - 3], [c.width >> 1, 2]];
    for (const [x, y] of edge) { const o = (y * c.width + x) * 4; if (d[o] < 240 || d[o + 1] < 240 || d[o + 2] < 240) dark++; }
    return { alpha, dark };
  }, f.buf.toString('base64'));
  expect(r).toEqual({ alpha: 255, dark: 0 });
});

test('validasi tetap berjalan sebelum PNG, JPG, atau berbagi', async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(navigator, { canShare: () => true, share: async () => { (window as unknown as { shared: number }).shared = ((window as unknown as { shared: number }).shared || 0) + 1; } });
  });
  await openEditor(page, 'invoice');
  await page.getByRole('button', { name: 'Kosongkan' }).click();
  let downloads = 0;
  page.on('download', () => downloads++);
  for (const item of [PNG150, JPG, /^Bagikan JPG/]) {
    await pick(page, item);
    await expect(page.locator('#toasts')).toContainText('perlu diperbaiki');
    await expect(page.locator('#form [aria-invalid=true]').first()).toBeFocused();
  }
  await expect(page.locator('#ddone')).toHaveCount(0);
  expect(downloads).toBe(0);
  expect(await page.evaluate(() => (window as unknown as { shared?: number }).shared)).toBeUndefined();
});

test('bagikan: tersedia hanya bila didukung, pembatalan tanpa pesan galat', async ({ page }) => {
  const ok = guard(page);
  await page.addInitScript(() => {
    const w = window as unknown as { shareLog: string[]; shareMode: string };
    w.shareLog = [];
    w.shareMode = 'ok';
    Object.assign(navigator, {
      canShare: (d: { files?: File[] }) => !!d.files?.length,
      share: async (d: { files: File[] }) => {
        w.shareLog.push(d.files.map((f) => `${f.name}|${f.type}`).join(','));
        if (w.shareMode === 'cancel') throw new DOMException('Share canceled', 'AbortError');
      },
    });
  });
  await openEditor(page, 'kuitansi');
  await pick(page, /^Bagikan PDF/);
  await keepSample(page, 'Tetap Bagikan');
  await expect(page.locator('#toasts')).toContainText('Dokumen dibagikan.');
  await pick(page, /^Bagikan JPG/);
  await keepSample(page, 'Tetap Bagikan');
  await expect.poll(() => page.evaluate(() => (window as unknown as { shareLog: string[] }).shareLog.length)).toBe(2);
  await expect(page.locator('#toasts .toast').last()).toContainText('Dokumen dibagikan.');
  const log = await page.evaluate(() => (window as unknown as { shareLog: string[] }).shareLog);
  expect(log[0]).toMatch(/\.pdf\|application\/pdf$/);
  expect(log[1]).toMatch(/\.jpg\|image\/jpeg$/);
  await page.evaluate(() => { (window as unknown as { shareMode: string }).shareMode = 'cancel'; });
  await pick(page, /^Bagikan JPG/);
  await keepSample(page, 'Tetap Bagikan');
  await expect.poll(() => page.evaluate(() => (window as unknown as { shareLog: string[] }).shareLog.length)).toBe(3);
  await page.waitForTimeout(300);
  await expect(page.locator('#toasts .toast.err')).toHaveCount(0);
  await expect(page.locator('#ddone')).toHaveCount(0);
  ok();

  // tanpa dukungan berbagi berkas, pilihan Bagikan disembunyikan
  const p2 = await page.context().newPage();
  await p2.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'canShare', { value: undefined, configurable: true }); });
  await openEditor(p2, 'kuitansi');
  await menu(p2).click();
  await expect(p2.getByRole('menuitem', { name: /^PDF/ })).toBeVisible();
  await expect(p2.getByRole('menuitem', { name: /^Bagikan/ })).toHaveCount(0);
});

test('menu format: keyboard, format terakhir diingat, tombol utama tetap PDF', async ({ page }) => {
  const ok = guard(page);
  await openEditor(page, 'invoice');
  const btn = menu(page);
  await expect(btn).toHaveAttribute('aria-haspopup', 'menu');
  await expect(btn).toHaveAttribute('aria-expanded', 'false');
  await btn.focus();
  await page.keyboard.press('Enter');
  await expect(btn).toHaveAttribute('aria-expanded', 'true');
  const items = page.getByRole('menuitem');
  await expect(items.first()).toBeFocused();
  await expect(items.first()).toContainText('PDF — format utama');
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('menuitem', { name: PNG150 })).toBeFocused();
  await page.keyboard.press('End');
  await expect(items.last()).toBeFocused();
  await page.keyboard.press('Home');
  await expect(items.first()).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(items.last()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(btn).toBeFocused();
  // Panah bawah pada tombol membuka menu; pilih JPG dengan Enter
  await page.keyboard.press('ArrowDown');
  await expect(items.first()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('menuitem', { name: JPG })).toBeFocused();
  const f = await download(page, async () => { await page.keyboard.press('Enter'); await keepSample(page); });
  expect(f.name).toMatch(/\.jpg$/);
  expect(await page.evaluate(() => localStorage.getItem('praktisin.format.invoice'))).toBe('jpg');
  await page.locator('#ddone').getByRole('button', { name: 'Tutup' }).click();
  // dibuka lagi: JPG ditandai terakhir dan langsung terfokus; tombol utama tetap PDF
  await page.reload();
  await expect(page.locator('#form')).toBeVisible();
  await expect(page.locator('.etop').getByRole('button', { name: 'Unduh PDF' })).toBeVisible();
  await menu(page).click();
  await expect(page.getByRole('menuitem', { name: JPG })).toBeFocused();
  await expect(page.getByRole('menuitem', { name: JPG })).toContainText('terakhir');
  // Tab menutup menu
  await page.keyboard.press('Tab');
  await expect(page.getByRole('menu')).toHaveCount(0);
  const pdf = await download(page, async () => { await page.locator('.etop').getByRole('button', { name: 'Unduh PDF' }).click(); await keepSample(page); });
  expect(pdf.name).toMatch(/\.pdf$/);
  // jenis dokumen lain punya ingatannya sendiri
  expect(await page.evaluate(() => localStorage.getItem('praktisin.format.kuitansi'))).toBeNull();
  ok();
});

test('ekspor lalu impor draf: keadaan identik, Urungkan, dan file salah ditolak', async ({ page }) => {
  const ok = guard(page);
  await openEditor(page, 'invoice');
  // ubah template, warna, font, kertas, data, dan unggah logo
  await page.locator('#sh-look').click();
  await page.locator('#sb-look').getByRole('button', { name: 'Corporate' }).click();
  await page.locator('#sb-look').getByRole('button', { name: 'Marun' }).click();
  await page.locator('#sb-look').getByRole('button', { name: 'Praktisin Serif' }).click();
  await page.locator('#f-paper').selectOption('F4');
  await page.locator('#f-no').fill('INV-CADANGAN');
  await page.locator('#sh-biz').click();
  const { png } = await import('./helpers');
  await page.locator('#f-logo').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: png() });
  await expect(page.locator('#pgs image').first()).toHaveAttribute('href', /^data:image\/png/);

  const drafMenu = page.getByRole('button', { name: 'Opsi draf lainnya' });
  await drafMenu.click();
  const ex = await download(page, () => page.getByRole('menuitem', { name: /^Ekspor Draf/ }).click());
  expect(ex.name).toBe('Invoice INV-CADANGAN.praktisin.json');
  const file = JSON.parse(ex.buf.toString());
  expect(file).toMatchObject({ format: 'praktisin-draf', version: 1, doc: 'invoice', state: { tpl: 'corporate', font: 'lora', paper: 'F4', accent: '#9F1239' } });
  expect(file.state.data.no).toBe('INV-CADANGAN');
  expect(file.state.data.logo.src).toMatch(/^data:image\/png;base64,/);

  // ubah semuanya, lalu impor kembali
  await page.getByRole('button', { name: 'Atur Ulang Formulir' }).click();
  await page.getByRole('button', { name: 'Kosongkan Formulir' }).click();
  await expect(page.locator('#f-no')).toHaveValue('INV-0001');
  const imp = (name: string, buffer: Buffer) => page.locator('#f-draf').setInputFiles({ name, mimeType: 'application/json', buffer });
  await imp(ex.name, ex.buf);
  await expect(page.locator('#toasts')).toContainText('Draf diimpor dari file.');
  await expect(page.locator('#f-no')).toHaveValue('INV-CADANGAN');
  await expect(page.locator('#tname')).toHaveText('Corporate');
  await expect(page.locator('#pgs image').first()).toHaveAttribute('href', file.state.data.logo.src);
  await drafMenu.click();
  const ex2 = await download(page, () => page.getByRole('menuitem', { name: /^Ekspor Draf/ }).click());
  expect(JSON.parse(ex2.buf.toString()).state).toEqual(file.state);

  // Urungkan mengembalikan keadaan sebelum impor
  await page.locator('#toasts').getByRole('button', { name: 'Urungkan' }).last().click();
  await expect(page.locator('#f-no')).toHaveValue('INV-0001');

  // file rusak, dokumen lain, versi tak dikenal: ditolak dengan pesan jelas, keadaan tidak berubah
  await imp('rusak.praktisin.json', Buffer.from('{"format":"praktisin-draf",'));
  await expect(page.locator('#toasts')).toContainText('File rusak atau bukan draf Praktisin.');
  await imp('lain.praktisin.json', Buffer.from(JSON.stringify({ ...file, doc: 'kuitansi' })));
  await expect(page.locator('#toasts')).toContainText('File ini berisi draf Kuitansi, bukan Invoice.');
  await imp('baru.praktisin.json', Buffer.from(JSON.stringify({ ...file, version: 9 })));
  await expect(page.locator('#toasts')).toContainText('Versi draf (9) tidak dikenali.');
  await expect(page.locator('#f-no')).toHaveValue('INV-0001');
  ok();
});

for (const w of [360, 390])
  test(`HP ${w}px: menu format sebagai lembar bawah, target sentuh >= 44 px, tanpa gulir horizontal`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 800 });
    await openEditor(page, 'invoice');
    const noX = async () => {
      const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
      expect(r.sw).toBeLessThanOrEqual(r.cw);
    };
    await noX();
    const bar = page.locator('.mbar');
    for (const b of await bar.getByRole('button').all()) {
      const box = (await b.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.x + box.width).toBeLessThanOrEqual(w);
    }
    await menu(page, '.mbar').click();
    const sheet = page.locator('.mnu');
    await expect(sheet).toBeVisible();
    // tunggu animasi muncul selesai, lalu lembar harus menempel di bawah selebar layar
    await expect.poll(async () => { const b = (await sheet.boundingBox())!; return [Math.round(b.x), Math.round(b.width), Math.round(b.y + b.height)]; }).toEqual([0, w, 800]);
    for (const it of await page.getByRole('menuitem').all()) expect((await it.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await noX();
    const f = await download(page, async () => { await page.getByRole('menuitem', { name: JPG }).click(); await keepSample(page); });
    expect(f.name).toMatch(/\.jpg$/);
    await page.locator('#ddone').getByRole('button', { name: 'Tutup' }).click();
    // menu draf juga lembar bawah, dan ketukan di luar menutupnya
    await page.getByRole('button', { name: 'Opsi draf lainnya' }).click();
    await expect(page.getByRole('menuitem', { name: /^Impor Draf/ })).toBeVisible();
    await noX();
    await page.mouse.click(w / 2, 40);
    await expect(page.getByRole('menu')).toHaveCount(0);
  });

test('bagikan: izin gestur habis menampilkan Bagikan Sekarang', async ({ page }) => {
  const ok = guard(page);
  await page.addInitScript(() => {
    const w = window as unknown as { n: number };
    w.n = 0;
    Object.assign(navigator, {
      canShare: () => true,
      share: async () => { if (w.n++ === 0) throw new DOMException('Must be handling a user gesture', 'NotAllowedError'); },
    });
  });
  await openEditor(page, 'kuitansi');
  await pick(page, /^Bagikan PDF/);
  await keepSample(page, 'Tetap Bagikan');
  const dlg = page.locator('#ddone');
  await expect(dlg).toContainText('Dokumen siap dibagikan');
  await expect(dlg.locator('#dn-meta')).toContainText('PDF, ');
  await dlg.getByRole('button', { name: 'Bagikan Sekarang' }).click();
  await expect(page.locator('#toasts')).toContainText('Dokumen dibagikan.');
  await expect(dlg).toHaveCount(0);
  ok();
});

const axe = (page: Page) => new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']);
for (const w of [1440, 390])
  test(`axe tanpa pelanggaran: menu format, menu draf, dialog sukses gambar (${w}px)`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.addInitScript(() => { Object.assign(navigator, { canShare: () => true, share: async () => {} }); });
    const check = async (what: string) => {
      await page.waitForTimeout(300);
      const r = await axe(page).analyze();
      expect(r.violations, `${what}\n${r.violations.map((v) => `${v.id}: ${v.help} ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')}`).join('\n')}`).toEqual([]);
    };
    await openEditor(page, 'invoice');
    const where = w > 1020 ? '.etop' : '.mbar';
    await menu(page, where).click();
    await expect(page.getByRole('menuitem', { name: /^Bagikan JPG/ })).toBeVisible();
    await check('menu format');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Opsi draf lainnya' }).click();
    await check('menu draf');
    await page.keyboard.press('Escape');
    await download(page, async () => { await pick(page, JPG, where); await keepSample(page); });
    await expect(page.locator('#ddone')).toBeVisible();
    await check('dialog sukses JPG');
  });

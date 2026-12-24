/* QR Code: hasil unduhan dibaca ulang dengan ZXing (wasm lokal), lalu alur, galat, logo, keyboard, dan tata letak. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';
import { TOOL_GUIDES } from '../../src/lib/tools/guides';
import { at, guard, png, SITE } from './helpers';

const URL_Q = '/tools/qr-code/', URL_W = '/tools/link-whatsapp/';
const req = createRequire(__filename);
const PDFJS = readFileSync(req.resolve('pdfjs-dist/build/pdf.min.mjs'), 'utf8');
const PDFJS_WORKER = readFileSync(req.resolve('pdfjs-dist/build/pdf.worker.min.mjs'), 'utf8');

test.beforeAll(async () => {
  await prepareZXingModule({ overrides: { wasmBinary: readFileSync(req.resolve('zxing-wasm/reader/zxing_reader.wasm')).buffer as ArrayBuffer }, fireImmediately: true });
});
/** Isi QR di dalam gambar PNG; gagal bila tidak ada tepat satu QR. */
const baca = async (b: Buffer) => {
  const L = await readBarcodes(new Uint8Array(b), { formats: ['QRCode'] });
  expect(L).toHaveLength(1);
  return L[0];
};
const ukuranPng = (b: Buffer) => [b.readUInt32BE(16), b.readUInt32BE(20)];

const jenis = (page: Page, n: string) => page.getByRole('radio', { name: n, exact: true });
const tombol = (page: Page, n: string) => page.getByRole('button', { name: n, exact: true });
const gambar = (page: Page) => page.locator('.q-gbr img');
const buka = async (page: Page) => {
  await page.goto(at(URL_Q));
  await page.waitForLoadState('networkidle');
};
const unduh = async (page: Page, n: 'Unduh PNG' | 'SVG' | 'PDF A4') => {
  const [d] = await Promise.all([page.waitForEvent('download'), tombol(page, n).click()]);
  await expect(tombol(page, n)).toBeEnabled();
  return { nama: d.suggestedFilename(), buf: readFileSync((await d.path())!) };
};
/** Gambar SVG atau halaman pertama PDF menjadi PNG di halaman lain, tanpa kode aplikasi. */
const jadiPng = async (page: Page, jenisBerkas: 'svg' | 'pdf', buf: Buffer) => {
  const p2 = await page.context().newPage();
  const r = await p2.evaluate(async ({ jenisBerkas, b64, lib, worker }) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const c = document.createElement('canvas'), g = c.getContext('2d')!;
    let info: number[];
    if (jenisBerkas === 'svg') {
      const x = new DOMParser().parseFromString(new TextDecoder().decode(bytes), 'image/svg+xml');
      if (x.querySelector('parsererror')) throw new Error('SVG rusak');
      const im = new Image();
      im.src = URL.createObjectURL(new Blob([bytes], { type: 'image/svg+xml' }));
      await im.decode();
      info = [im.width, im.height];
      [c.width, c.height] = info;
      g.drawImage(im, 0, 0);
    } else {
      const js = (s: string) => URL.createObjectURL(new Blob([s], { type: 'text/javascript' }));
      const pdfjs = await import(/* @vite-ignore */ js(lib));
      pdfjs.GlobalWorkerOptions.workerSrc = js(worker);
      const doc = await pdfjs.getDocument({ data: bytes }).promise, pg = await doc.getPage(1), v = pg.getViewport({ scale: 2 });
      info = [doc.numPages, v.width / 2, v.height / 2];
      [c.width, c.height] = [v.width, v.height];
      await pg.render({ canvas: c, canvasContext: g, viewport: v }).promise;
    }
    return { info, b64: c.toDataURL('image/png').split(',')[1] };
  }, { jenisBerkas, b64: buf.toString('base64'), lib: PDFJS, worker: PDFJS_WORKER });
  await p2.close();
  return { info: r.info, buf: Buffer.from(r.b64, 'base64') };
};

/* ---------- baca ulang ---------- */

const PESAN = 'Halo 👋\n*menu* & <1>?';
const KASUS: [string, (page: Page) => Promise<void>, string][] = [
  ['link', async (p) => { await p.getByLabel('Alamat link').fill('https://tokoku.com/menu?meja=1&x=é#a'); }, 'https://tokoku.com/menu?meja=1&x=%C3%A9#a'],
  ['teks', async (p) => { await jenis(p, 'Teks').check(); await p.getByLabel('Teks', { exact: true }).and(p.locator('textarea')).fill('Rak <A> & "B" \\ ;\n☕ 👨‍👩‍👧 é'); }, 'Rak <A> & "B" \\ ;\n☕ 👨‍👩‍👧 é'],
  ['whatsapp', async (p) => { await jenis(p, 'WhatsApp').check(); await p.getByLabel('Nomor WhatsApp').fill('0812-3456-7890'); await p.locator('#q-pesan').fill(PESAN); }, `https://wa.me/6281234567890?text=${encodeURIComponent(PESAN)}`],
  ['wifi', async (p) => {
    await jenis(p, 'WiFi').check();
    await p.getByLabel('Nama jaringan (SSID)').fill('Kopi; "Kita", 1:2\\☕');
    await p.getByLabel('Sandi WiFi').fill('a;b,c:d"e\\f<&>');
    await p.getByLabel('Jaringan tersembunyi').check();
  }, 'WIFI:T:WPA;S:Kopi\\; \\"Kita\\"\\, 1\\:2\\\\☕;P:a\\;b\\,c\\:d\\"e\\\\f<&>;H:true;;'],
];
/** Hitam di atas putih, lalu pasangan di batas kontras 4,5: warna QR paling terang dan latar paling gelap yang diizinkan. */
const WARNA = [['#0f172a', '#ffffff'], ['#767676', '#ffffff'], ['#000000', '#757575'], ['#c10000', '#ffd1ff']];

for (const [id, isi, mau] of KASUS)
  for (const logo of [false, true])
    test(`baca ulang ${id} ${logo ? 'dengan' : 'tanpa'} logo: PNG, SVG, dan PDF di semua batas warna`, async ({ page }) => {
      const ok = guard(page);
      await buka(page);
      await isi(page);
      await page.getByLabel('Teks ajakan').fill('Pindai <di sini> & "pesan"');
      if (logo) {
        await page.locator('#q-logo').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: png(600, 600, [220, 38, 38]) });
        await expect(page.getByAltText('Logo terpasang')).toBeVisible();
      }
      for (const [g, l] of WARNA) {
        await page.locator('#q-gelap-lain').fill(g);
        await page.locator('#q-latar-lain').fill(l);
        const apa = `${id} ${g} ${l}`;
        for (const px of ['512', '1024', '2048']) {
          await page.getByRole('radio', { name: `${px} px` }).check();
          const b = await unduh(page, 'Unduh PNG'), r = await baca(b.buf);
          expect(b.nama).toBe(`qr-${id}-${px}px.png`);
          expect(ukuranPng(b.buf)[0]).toBe(+px);
          expect(r.text, `${apa} PNG ${px}`).toBe(mau);
          expect(r.ecLevel).toBe(logo ? 'H' : 'M');
        }
        const s = await unduh(page, 'SVG');
        expect(s.nama).toBe(`qr-${id}.svg`);
        expect((s.buf.toString().match(/<image /g) || []).length).toBe(logo ? 1 : 0);
        expect((await baca((await jadiPng(page, 'svg', s.buf)).buf)).text, `${apa} SVG`).toBe(mau);
        const d = await unduh(page, 'PDF A4'), h = await jadiPng(page, 'pdf', d.buf);
        expect(d.nama).toBe(`qr-${id}-a4.pdf`);
        expect(h.info[0]).toBe(1);
        expect(h.info[1]).toBeCloseTo(595.28, 0);
        expect(h.info[2]).toBeCloseTo(841.89, 0);
        expect((await baca(h.buf)).text, `${apa} PDF`).toBe(mau);
      }
      ok();
    });

test('baca ulang isi terpanjang: 300 byte tanpa logo dan 100 byte dengan logo, di PNG terkecil', async ({ page }) => {
  await buka(page);
  await jenis(page, 'Teks').check();
  await page.getByRole('radio', { name: '512 px' }).check();
  await page.locator('#q-teks').fill('👋'.repeat(75));
  expect((await baca((await unduh(page, 'Unduh PNG')).buf)).text).toBe('👋'.repeat(75));
  await page.locator('#q-teks').fill('👋'.repeat(75) + 'a');
  await expect(page.locator('.q-gbr')).toContainText('301 dari 300 byte');
  await expect(tombol(page, 'Unduh PNG')).toBeDisabled();
  await page.locator('#q-teks').fill('👋'.repeat(25));
  await page.locator('#q-logo').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: png(900, 300) });
  await expect(page.getByAltText('Logo terpasang')).toBeVisible();
  expect((await baca((await unduh(page, 'Unduh PNG')).buf)).text).toBe('👋'.repeat(25));
  await page.locator('#q-teks').fill('👋'.repeat(25) + 'a');
  await expect(page.locator('.q-gbr')).toContainText('101 dari 100 byte');
  await expect(page.locator('.q-gbr')).toContainText('Hapus logo agar muat');
  for (const n of ['Unduh PNG', 'SVG', 'PDF A4']) await expect(tombol(page, n)).toBeDisabled();
  await tombol(page, 'Hapus Logo').click();
  await expect(gambar(page)).toBeVisible();
});

/* ---------- alur ---------- */

test('isian tiap jenis tidak hilang saat berpindah, tanpa jejak di URL atau penyimpanan', async ({ page }) => {
  const ok = guard(page);
  await buka(page);
  await page.getByLabel('Alamat link').fill('https://rahasia-link.com');
  await expect(page.locator('#q-muatan')).toHaveText('https://rahasia-link.com');
  await jenis(page, 'WiFi').check();
  await expect(page.getByLabel('Alamat link')).toBeHidden();
  await expect(gambar(page)).toHaveCount(0);
  await expect(page.locator('main')).toContainText('Siapa pun yang memindai QR ini bisa melihat sandi');
  await page.getByLabel('Nama jaringan (SSID)').fill('Rumah');
  await page.getByLabel('Sandi WiFi').fill('rahasia-wifi');
  await expect(gambar(page)).toBeVisible();
  await expect(page.locator('#q-muatan')).toHaveCount(0);
  await jenis(page, 'Teks').check();
  await page.locator('#q-teks').fill('rahasia-teks');
  await jenis(page, 'Link').check();
  await expect(page.getByLabel('Alamat link')).toHaveValue('https://rahasia-link.com');
  await expect(page.locator('#q-muatan')).toHaveText('https://rahasia-link.com');
  await jenis(page, 'WiFi').check();
  await expect(page.getByLabel('Sandi WiFi')).toHaveValue('rahasia-wifi');
  await page.getByLabel('Jenis keamanan').selectOption('nopass');
  await expect(page.getByLabel('Sandi WiFi')).toBeHidden();
  await expect(gambar(page)).toBeVisible();
  await expect(page).toHaveURL(at(URL_Q));
  const jejak = await page.evaluate(async () => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie, history.state, (await indexedDB.databases()).map((d) => d.name)]));
  expect(jejak).not.toMatch(/rahasia|praktisin\./);
  ok();
});

test('link tanpa awalan ditawari https, dan awalan lain ditolak', async ({ page }) => {
  await buka(page);
  const k = page.getByLabel('Alamat link'), info = page.locator('#q-link-info');
  await k.fill('tokoku.com/menu');
  await expect(info).toContainText('Maksudmu https://tokoku.com/menu?');
  await expect(tombol(page, 'Unduh PNG')).toBeDisabled();
  await tombol(page, 'Ya').click();
  await expect(k).toHaveValue('https://tokoku.com/menu');
  await expect(k).toBeFocused();
  await expect(page.locator('#q-muatan')).toHaveText('https://tokoku.com/menu');
  for (const v of ['javascript:alert(1)', 'ftp://tokoku.com', 'halo semua', 'https://toko']) {
    await k.fill(v);
    await expect(info, v).toContainText('Contoh: https://tokoku.com.');
    await expect(k).toHaveAttribute('aria-invalid', 'true');
    await expect(tombol(page, 'Unduh PNG')).toBeDisabled();
  }
});

test('warna yang sulit dipindai menghentikan unduhan dan memberi alasan', async ({ page }) => {
  await buka(page);
  await page.getByLabel('Alamat link').fill('https://tokoku.com');
  await page.getByRole('radio', { name: 'Ungu' }).check({ force: true });
  await expect(gambar(page)).toHaveAttribute('src', /%236d28d9/);
  await page.locator('#q-gelap-lain').fill('#777777');
  await expect(page.locator('.q-gbr')).toContainText('Beda warna QR dan latarnya kurang');
  for (const n of ['Unduh PNG', 'SVG', 'PDF A4']) await expect(tombol(page, n)).toBeDisabled();
  await page.locator('#q-latar-lain').fill('#000000');
  await expect(page.locator('.q-gbr')).toContainText('harus lebih gelap');
  await page.getByRole('radio', { name: 'Hitam' }).check({ force: true });
  await page.getByRole('radio', { name: 'Krem' }).check({ force: true });
  await expect(gambar(page)).toBeVisible();
});

test('logo: jenis diperiksa dari isi, SVG dan berkas besar ditolak, logo lama tetap', async ({ page }) => {
  await buka(page);
  await page.getByLabel('Alamat link').fill('https://tokoku.com');
  const pilih = (name: string, mimeType: string, buffer: Buffer) => page.locator('#q-logo').setInputFiles({ name, mimeType, buffer });
  const info = page.locator('#q-logo-info');
  await pilih('a.png', 'image/png', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'));
  await expect(info).toContainText('SVG belum bisa dipakai');
  await pilih('a.jpg', 'image/jpeg', Buffer.from('GIF89a aaaaaaaaaaa'));
  await expect(info).toContainText('bukan gambar PNG, JPG, atau WebP');
  await pilih('a.png', 'image/png', Buffer.concat([png(), Buffer.alloc(5_000_000)]));
  await expect(info).toContainText('melebihi 5 MB');
  await pilih('a.png', 'image/png', png().subarray(0, 40));
  await expect(info).toContainText('tidak bisa dibaca');
  await expect(page.getByAltText('Logo terpasang')).toHaveCount(0);
  await pilih('salah-nama.txt', 'text/plain', png(1200, 600));
  const l = page.getByAltText('Logo terpasang');
  await expect(l).toHaveAttribute('width', '400');
  await expect(l).toHaveAttribute('height', '200');
  await expect(info).not.toHaveClass(/bad/);
  await pilih('b.png', 'image/png', Buffer.from('bukan gambar'));
  await expect(info).toContainText('bukan gambar');
  await expect(l).toBeVisible();
});

test('Link WhatsApp ke QR: isian berpindah lewat memori, isi QR sama dengan link, hilang setelah dimuat ulang', async ({ page }) => {
  const ok = guard(page);
  await page.goto(at(URL_W));
  await page.waitForLoadState('networkidle');
  const T = tombol(page, 'Buat QR dari Link Ini');
  await expect(T).toBeDisabled();
  await page.getByLabel('Nomor WhatsApp').fill('0812 3456 7890');
  await page.getByLabel('Pesan pembuka (opsional)').fill('Halo 👋\nmau pesan');
  const link = await page.locator('#w-link').textContent();
  await T.click();
  await expect(page).toHaveURL(at(URL_Q));
  await expect(jenis(page, 'WhatsApp')).toBeChecked();
  await expect(page.getByLabel('Nomor WhatsApp')).toHaveValue('0812 3456 7890');
  await expect(page.locator('#q-muatan')).toHaveText(link!);
  expect((await baca((await unduh(page, 'Unduh PNG')).buf)).text).toBe(link);
  expect(await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, history.state, location.href]))).not.toMatch(/3456|Halo/);
  await page.locator('.guide').getByRole('link', { name: 'Link WhatsApp' }).click();
  await expect(page).toHaveURL(at(URL_W));
  await page.locator('.guide').getByRole('link', { name: 'QR Code' }).click();
  await expect(page).toHaveURL(at(URL_Q));
  await expect(jenis(page, 'Link')).toBeChecked(); // titipan hanya dipakai sekali
  await expect(page.locator('#q-nomor')).toHaveValue('');
  ok();
});

test('jsPDF baru dimuat saat PDF diminta', async ({ page }) => {
  await buka(page);
  await page.getByLabel('Alamat link').fill('https://tokoku.com');
  const js: string[] = [];
  page.on('response', async (r) => { if (r.url().endsWith('.js')) js.push(await r.text().catch(() => '')); });
  await unduh(page, 'Unduh PNG');
  await unduh(page, 'SVG');
  expect(js.filter((s) => s.includes('jsPDF'))).toEqual([]);
  await unduh(page, 'PDF A4');
  await expect.poll(() => js.some((s) => s.includes('jsPDF'))).toBe(true);
});

test('Bagikan hanya tampil bila perangkat mendukung, dan mengirim PNG', async ({ page, browser }) => {
  const c = await browser.newContext({ baseURL: test.info().project.use.baseURL });
  const p = await c.newPage();
  await p.addInitScript(() => {
    Object.assign(navigator, { canShare: () => true, share: async (d: ShareData) => { (window as unknown as { __s: unknown }).__s = d.files!.map((f) => [f.name, f.type, f.size > 500]); } });
  });
  await buka(p);
  await p.getByLabel('Alamat link').fill('https://tokoku.com');
  await tombol(p, 'Bagikan').click();
  await expect.poll(() => p.evaluate(() => (window as unknown as { __s: unknown }).__s)).toEqual([['qr-link-1024px.png', 'image/png', true]]);
  await c.close();
  await page.addInitScript(() => { Object.assign(navigator, { canShare: undefined }); });
  await buka(page);
  await expect(tombol(page, 'Bagikan')).toHaveCount(0);
});

test('keyboard dan pembaca layar: jenis dipilih dengan panah, hasil diumumkan tanpa sandi', async ({ page }) => {
  await buka(page);
  await expect(page.getByRole('group', { name: 'Jenis isi' })).toBeVisible();
  await jenis(page, 'Link').focus();
  for (const n of ['Teks', 'WhatsApp', 'WiFi']) {
    await page.keyboard.press('ArrowRight');
    await expect(jenis(page, n)).toBeFocused();
    await expect(jenis(page, n)).toBeChecked();
  }
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Nama jaringan (SSID)')).toBeFocused();
  await page.keyboard.type('Rumah');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.type('1234567');
  const s = page.locator('.qr [role=status]');
  await expect(s).toHaveText('Sandi WPA terdiri dari 8 sampai 63 karakter.');
  await expect(page.getByLabel('Sandi WiFi')).toHaveAccessibleDescription(/8 sampai 63/);
  await page.keyboard.type('8');
  await expect(s).toHaveText('QR WiFi siap diunduh.');
  await page.getByRole('radio', { name: '1024 px' }).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Tab');
  await expect(tombol(page, 'Unduh PNG')).toBeFocused();
  const [d] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]);
  expect(d.suggestedFilename()).toBe('qr-wifi-2048px.png');
});

test('ketikan dan jenis yang dipilih sebelum JavaScript siap tidak hilang', async ({ page }) => {
  let lepas = () => {};
  const tahan = new Promise<void>((r) => { lepas = r; });
  await page.route(/\/_next\/.*\.js/, async (r) => { await tahan; await r.continue(); });
  await page.goto(at(URL_Q), { waitUntil: 'commit' });
  await page.getByLabel('Alamat link').fill('https://tokoku.com');
  await page.getByLabel('Teks ajakan').fill('Pindai');
  lepas();
  await expect(page.getByAltText('QR Link dengan ajakan “Pindai”')).toBeVisible();
});

for (const w of [360, 390, 768, 1440])
  test(`tata letak ${w}px: pratinjau dekat, target sentuh 44 px, tanpa gulir samping di semua jenis`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 844 });
    await buka(page);
    const kotak = async (l: Locator) => (await l.boundingBox())!;
    await page.getByLabel('Alamat link').fill('https://tokoku.com/' + 'a'.repeat(200));
    await expect(gambar(page)).toBeVisible();
    const g = await kotak(page.locator('.q-gbr'));
    expect(g.y + g.height / 2, 'setengah QR lebih terlihat tanpa menggulir').toBeLessThan(844);
    for (const [, l] of [['link', 'Link'], ['teks', 'Teks'], ['whatsapp', 'WhatsApp'], ['wifi', 'WiFi']]) {
      await jenis(page, l).check({ force: true });
      expect(await page.evaluate(() => document.documentElement.scrollWidth), l).toBeLessThanOrEqual(w);
      const kecil = await page.locator('.tp-c :is(button,input,textarea,select)').evaluateAll((L) => L.filter((e) => e.checkVisibility() && !e.matches('[type=file]')).map((e) => {
        const r = (e.matches('[type=checkbox]') ? e.closest('label')! : e).getBoundingClientRect();
        return [e.id || e.textContent || e.getAttribute('value'), r.width, r.height] as const;
      }).filter(([, a, b]) => a < 44 || b < 44));
      expect(kecil, l).toEqual([]);
    }
    const f = await kotak(page.locator('label[for=q-logo]'));
    expect(f.height).toBeGreaterThanOrEqual(44);
  });

for (const w of [390, 1440])
  test(`axe WCAG 2.2 AA: semua jenis, galat, dan logo (${w}px)`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await buka(page);
    const cek = async (apa: string) => {
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(r.violations.map((v) => `${apa} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    };
    for (const l of ['Teks', 'WhatsApp', 'WiFi', 'Link']) {
      await jenis(page, l).check({ force: true });
      await cek(l);
    }
    await page.getByLabel('Alamat link').fill('tokoku.com');
    await expect(page.locator('#q-link-info')).toContainText('Maksudmu');
    await cek('ditanya');
    await page.getByLabel('Alamat link').fill('https://tokoku.com');
    await page.locator('#q-logo').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: png() });
    await expect(page.getByAltText('Logo terpasang')).toBeVisible();
    await cek('hasil dan logo');
    await page.locator('#q-gelap-lain').fill('#cccccc');
    await page.locator('#q-logo').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('x') });
    await expect(page.locator('.q-gbr .bad')).toBeVisible();
    await cek('galat');
  });

test('satu canonical untuk semua jenis', async ({ page }) => {
  await page.goto(at(URL_Q + '?jenis=wifi'));
  await expect(page.locator('link[rel=canonical]')).toHaveCount(1);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE + URL_Q);
});

test.describe('tanpa JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('formulir awal, pesan noscript, dan panduan terlihat; Enter tidak menulis isian ke URL', async ({ page }) => {
    await page.goto(at(URL_Q));
    await expect(page.getByRole('heading', { level: 1, name: 'QR Code Generator' })).toBeVisible();
    await expect(page.locator('noscript .nojs')).toBeVisible();
    await expect(page.locator('.guide')).toContainText(TOOL_GUIDES.qr.steps[0]);
    await expect(tombol(page, 'Unduh PNG')).toBeDisabled();
    await page.getByLabel('Alamat link').fill('https://tokoku.com');
    await page.getByLabel('Alamat link').press('Enter');
    await expect(page).toHaveURL(at(URL_Q));
  });
});

/* Kompres PDF: teks tetap teks, gambar yang aman dikecilkan, dan yang lain dibiarkan. PDF dibuat di sini, tanpa data orang sungguhan. */
import { deflateSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { PDFDocument, PDFName, PDFRawStream } from '@cantoo/pdf-lib';
import { expect, test, type Page } from '@playwright/test';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { jpg } from '../contoh/gambar';
import { aliran, nomorLain, pdf, polos } from '../contoh/pdf';
import { buka, hasil, pilih, piksel, proses, unduh, utama, type F } from './gambar.bantu';
import { guard } from './helpers';

const URL = '/tools/kompres-pdf/', W = 800, H = 600;
const f = (name: string, buffer: Buffer): F => ({ name, buffer, mimeType: 'application/pdf' });
/** Gradasi dengan sedikit derau: seperti foto, dan arahnya terlihat dari warnanya. */
const titik = (x: number, y: number): [number, number, number] => { let a = Math.imul(x, 374761393) + Math.imul(y, 668265263); a = Math.imul(a ^ a >>> 13, 1274126177); const n = (a >>> 16) % 17; return [Math.floor(40 + 180 * x / W + n), Math.floor(40 + 180 * y / H + n), 90 + n]; };
const foto = jpg({ w: W, h: H, warna: titik });
const mentah = Buffer.from(Array.from({ length: W * H }, (_, i) => titik(i % W, Math.floor(i / W))).flat());
const gambar = (isi: Buffer, saring: string, lain = '', w = W, h = H, cs = '/DeviceRGB') => aliran(isi.toString('latin1'), `/Type/XObject/Subtype/Image/Width ${w}/Height ${h}/BitsPerComponent 8/ColorSpace${cs}/Filter/${saring}${lain}`);
/** Satu halaman bergambar; `cm` adalah letaknya dalam pt. */
const satu = (objek: string[], cm = '200 0 0 150 50 100') => pdf([{ teks: 'Tetap teks', isi: `\nq ${cm} cm /G Do Q`, sumber: `/XObject<</G ${nomorLain(1)} 0 R>>` }], { lain: objek });
const gambarDi = async (b: Buffer) => { const d = await PDFDocument.load(new Uint8Array(b)); return d.context.enumerateIndirectObjects().flatMap(([, o]) => (o instanceof PDFRawStream && String(o.dict.get(PDFName.of('Subtype'))) === '/Image' ? [o] : [])); };
const angka = (o: PDFRawStream, k: string) => +String(o.dict.get(PDFName.of(k)));
const teks = async (b: Buffer) => { const d = await getDocument({ data: new Uint8Array(b), verbosity: 0 }).promise; return (await (await d.getPage(1)).getTextContent()).items.map((x) => ('str' in x ? x.str : '')).join(''); };
const kompres = async (page: Page, b: Buffer, mutu = 'Seimbang') => {
  await buka(page, URL);
  await page.getByRole('radio', { name: mutu }).check({ force: true });
  await proses(page, [f('scan.pdf', b)]);
  return (await unduh(page, 'Unduh scan-kecil.pdf')).isi;
};
const dekat = async (page: Page, o: PDFRawStream, x: number, y: number, harap: number[]) => {
  const p = await piksel(page, Buffer.from(o.getContents())), i = (Math.floor(y * p.h) * p.w + Math.floor(x * p.w)) * 4;
  for (let c = 0; c < 3; c++) expect(Math.abs(p.d[i + c] - harap[c]), `kanal ${c}: ${p.d[i + c]} dan ${harap[c]}`).toBeLessThan(22);
};

test('foto JPG dikecilkan ke dpi pilihan, teks tetap bisa dipilih, dan arahnya benar', async ({ page }) => {
  const ok = guard(page), asal = satu([gambar(foto, 'DCTDecode')]), r = await kompres(page, asal);
  expect(r.length).toBeLessThan(asal.length * 0.5);
  expect(await teks(r)).toBe(await teks(asal));
  const [g] = await gambarDi(r);
  expect([angka(g, 'Width'), angka(g, 'Height')]).toEqual([417, 313]); // 200 x 150 pt pada 150 dpi
  await dekat(page, g, 0.1, 0.9, titik(W * 0.1, H * 0.9));
  await dekat(page, g, 0.9, 0.1, titik(W * 0.9, H * 0.1));
  await expect(hasil(page)).toContainText('1 dari 1 gambar dikompres ulang.');
  ok();
});

test('gambar tanpa kompresi foto, dengan saringan dan topeng tembus, menjadi JPG yang benar', async ({ page }) => {
  const baris = Buffer.alloc(H * (W * 3 + 1));
  for (let y = 0; y < H; y++) { // saringan PNG "Up"
    baris[y * (W * 3 + 1)] = 2;
    for (let i = 0; i < W * 3; i++) baris[y * (W * 3 + 1) + 1 + i] = mentah[y * W * 3 + i] - (y ? mentah[(y - 1) * W * 3 + i] : 0);
  }
  const topeng = nomorLain(1) + 1, r = await kompres(page, satu([
    gambar(deflateSync(baris), 'FlateDecode', `/DecodeParms<</Predictor 15/Colors 3/BitsPerComponent 8/Columns ${W}>>/SMask ${topeng} 0 R`),
    gambar(deflateSync(Buffer.alloc(W * H, 128)), 'FlateDecode', '', W, H, '/DeviceGray'),
  ], '0 200 -150 0 200 100'), 'Tinggi');
  const L = await gambarDi(r), g = L.find((o) => o.dict.has(PDFName.of('SMask')))!, s = L.find((o) => o !== g)!;
  expect(String(g.dict.get(PDFName.of('Filter')))).toBe('/DCTDecode');
  expect(g.dict.has(PDFName.of('DecodeParms'))).toBe(false);
  expect([angka(g, 'Width'), angka(g, 'Height'), angka(s, 'Width')]).toEqual([556, 417, W]); // gambar diputar 90 derajat
  await dekat(page, g, 0.2, 0.8, titik(W * 0.2, H * 0.8));
});

test('foto abu-abu tetap abu-abu', async ({ page }) => {
  const abu = Buffer.from(Array.from({ length: W * H }, (_, i) => titik(i % W, Math.floor(i / W))[0]));
  const [g] = await gambarDi(await kompres(page, satu([gambar(deflateSync(abu), 'FlateDecode', '', W, H, '/DeviceGray')])));
  expect(String(g.dict.get(PDFName.of('ColorSpace')))).toBe('/DeviceRGB');
  await dekat(page, g, 0.8, 0.5, Array(3).fill(titik(W * 0.8, 0)[0]));
});

for (const [nama, isi, pesan] of [
  ['PDF teks', () => polos('Teks', 5), 'tanpa gambar'],
  ['gambar berwarna sedikit', () => satu([gambar(deflateSync(Buffer.from(mentah.map((v) => (v > 128 ? 255 : 0)))), 'FlateDecode')]), 'jenis yang tidak diubah'],
  ['gambar JPG rusak', () => satu([gambar(foto.subarray(0, 4000), 'DCTDecode')]), 'jenis yang tidak diubah'],
  ['gambar bertopeng warna', () => satu([gambar(foto, 'DCTDecode', '/Mask[0 5 0 5 0 5]')]), 'jenis yang tidak diubah'],
] as const)
  test(`${nama}: file asli dipertahankan dan dijelaskan`, async ({ page }) => {
    const ok = guard(page);
    await buka(page, URL);
    await proses(page, [f('a.pdf', isi())]);
    await expect(hasil(page).getByRole('heading')).toHaveText('PDF ini sudah ringkas');
    await expect(hasil(page)).toContainText(pesan);
    await expect(hasil(page).getByRole('button')).toHaveCount(0);
    ok();
  });

test('PDF bersandi, dibatasi, dan rusak', async ({ page }) => {
  const sandi = (n: string) => readFileSync(join(__dirname, '../contoh/sandi', n + '.pdf'));
  await buka(page, URL);
  await pilih(page, [f('a.pdf', sandi('aes-256'))]);
  await expect(utama(page)).toBeDisabled();
  await page.getByLabel('Sandi untuk membuka file ini').fill('rahasia');
  await page.getByRole('button', { name: 'Buka', exact: true }).click();
  await expect(page.getByText('Hasilnya tidak bersandi.')).toBeVisible();
  await expect(utama(page)).toBeEnabled();
  for (const b of [sandi('batas-tanpa-sandi'), polos('A', 3).subarray(0, 500), Buffer.alloc(0), foto]) {
    await pilih(page, [f('b.pdf', b)]);
    await expect(page.locator('.bk-l .bad')).toBeVisible();
    await expect(utama(page)).toBeDisabled();
  }
});

for (const w of [360, 1440])
  test(`${w} px: hasil tampil rapi dan lolos axe`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await kompres(page, satu([gambar(foto, 'DCTDecode')]), 'Kecil');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect((await new AxeBuilder({ page }).include('.tp').analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
  });

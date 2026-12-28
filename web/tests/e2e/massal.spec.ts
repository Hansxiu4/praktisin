/* Sertifikat Massal: tempelan, CSV, dan Excel sampai PDF atau ZIP. Semua nama karangan. */
import AxeBuilder from '@axe-core/playwright';
import { PDFDocument } from '@cantoo/pdf-lib';
import { unzipSync } from 'fflate';
import { expect, test, type Page } from '@playwright/test';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { xlsx } from '../contoh/xlsx';
import { buka, hasil, jejak, unduh, utama } from './gambar.bantu';
import { at, guard } from './helpers';

const URL = '/tools/sertifikat-massal/';
const teksPdf = async (b: Uint8Array) => {
  const d = await getDocument({ data: new Uint8Array(b), verbosity: 0 }).promise, L: string[] = [];
  for (let i = 1; i <= d.numPages; i++) L.push((await (await d.getPage(i)).getTextContent()).items.map((x) => ('str' in x ? x.str : '')).join(' '));
  return L;
};
const tempel = (page: Page, s: string) => page.getByLabel('Nama penerima, satu per baris').fill(s);
const siap = (page: Page, n: number) => expect(page.getByText(`${n} sertifikat siap.`)).toBeVisible();
const contoh = (page: Page) => page.getByLabel('Tetap pakai data contoh').check();
const buat = async (page: Page) => { await expect(utama(page)).toBeEnabled(); await utama(page).click(); await expect(hasil(page)).toBeVisible(); };
const pilihFile = async (page: Page, name: string, buffer: Buffer) => {
  await page.getByRole('radio', { name: 'File CSV atau Excel' }).check({ force: true });
  await page.locator('.tb input[type=file]').setInputFiles({ name, buffer, mimeType: 'application/octet-stream' });
};

test('10 nama tempelan menjadi satu PDF 10 halaman bernomor urut, tanpa jejak', async ({ page }) => {
  const ok = guard(page);
  await buka(page, URL);
  const nama = Array.from({ length: 10 }, (_, i) => `Peserta ${'ABCDEFGHIJ'[i]}, S.Pd.`), awal = await jejak(page);
  await tempel(page, nama.join('\n'));
  await siap(page, 10);
  await expect(utama(page)).toBeDisabled();
  await expect(page.locator('#sm-kurang')).toContainText('ganti data contoh');
  await expect(page.getByRole('img', { name: 'Pratinjau sertifikat Peserta A, S.Pd.' })).toBeVisible();
  await contoh(page);
  await buat(page);
  const r = await unduh(page, /^Unduh/), T = await teksPdf(r.isi);
  expect(r.nama).toBe('Sertifikat 10 orang.pdf');
  expect(T).toHaveLength(10);
  T.forEach((t, i) => { expect(t).toContain(nama[i]); expect(t).toContain(`${String(21 + i).padStart(3, '0')}/KBN/I/2027`); });
  expect((await jejak(page)).includes('Peserta A')).toBe(false);
  expect(awal.includes('Peserta')).toBe(false);
  ok();
});

test('Excel: kolom ditebak, baris bermasalah tampil semua, dilewati, lalu ZIP satu PDF per orang', async ({ page }) => {
  const ok = guard(page);
  await buka(page, URL);
  await pilihFile(page, 'peserta.xlsx', xlsx({ Peserta: [['Nama Lengkap', 'Nomor Sertifikat', 'Sebagai'], ['Ani Lestari', 'A-1', 'Juara 1'], ['李明', 'A-2', 'Peserta'], [null, 'A-3', 'Peserta'], ['Budi Hartono', 'A-4', 'Peserta'], ['budi hartono', 'A-5', 'Juri']] }));
  await siap(page, 3);
  await expect(page.getByLabel('Nomor sertifikat')).toHaveValue('1');
  const buruk = page.getByRole('list', { name: '2 baris tidak bisa dibuat' }).getByRole('listitem');
  await expect(buruk).toHaveText([/Baris 3: 李明.*李 明/, /Baris 4.*Nama kosong/]);
  await expect(page.getByRole('list', { name: '2 baris perlu dipastikan' }).getByRole('listitem')).toHaveText([/Baris 5.*sama dengan baris 6/, /Baris 6.*sama dengan baris 5/]);
  await contoh(page);
  await page.getByLabel('Lewati 2 baris ini').check();
  await expect(utama(page)).toBeDisabled();
  await page.getByLabel('Sudah saya periksa, tetap buat').check();
  await page.getByRole('radio', { name: 'ZIP' }).check({ force: true });
  await buat(page);
  const r = await unduh(page, /^Unduh/), Z = unzipSync(new Uint8Array(r.isi));
  expect(r.nama).toBe('Sertifikat 3 orang.zip');
  expect(Object.keys(Z)).toEqual(['Sertifikat Ani Lestari.pdf', 'Sertifikat Budi Hartono.pdf', 'Sertifikat budi hartono (2).pdf']);
  const t = (await teksPdf(Z['Sertifikat Ani Lestari.pdf']))[0];
  for (const s of ['Ani Lestari', 'Nomor: A-1', 'Juara 1']) expect(t).toContain(s);
  // mengubah kolom membatalkan persetujuan dan hasil lama
  await page.getByLabel('Nomor sertifikat').selectOption({ label: 'Tanpa nomor' });
  await expect(hasil(page)).toHaveCount(0);
  await expect(page.getByLabel('Lewati 2 baris ini')).not.toBeChecked();
  ok();
});

test('mengikuti editor: isian dan template terbawa, dan daftar nama tetap ada saat kembali', async ({ page }) => {
  await buka(page, URL);
  await tempel(page, 'Ani Lestari\nBudi Hartono');
  await siap(page, 2);
  await page.getByRole('link', { name: 'Ubah di Editor Sertifikat' }).click();
  await expect(page).toHaveURL(at('/buat/sertifikat/'));
  await page.locator('#sh-biz').click();
  await page.getByLabel('Nama penyelenggara').fill('Panitia Uji Coba');
  await page.getByLabel('Nomor sertifikat').fill('099/UJI');
  await page.getByRole('button', { name: 'Simpan Draf di perangkat ini' }).click();
  await expect(page.getByText(/tersimpan/i).first()).toBeVisible();
  await page.goBack();
  await siap(page, 2);
  await expect(page.locator('#sm-teks')).toHaveValue('Ani Lestari\nBudi Hartono');
  await expect(page.getByText('Panitia Uji Coba').first()).toBeVisible();
  await contoh(page);
  await buat(page);
  const T = await teksPdf((await unduh(page, /^Unduh/)).isi);
  expect(T[0]).toContain('Panitia Uji Coba');
  expect(T[1]).toContain('100/UJI');
});

test('mengetik lagi membatalkan persetujuan; galat dan file lain dijelaskan', async ({ page }) => {
  await buka(page, URL);
  await tempel(page, 'Ani\nAni');
  await page.getByLabel('Sudah saya periksa, tetap buat').check();
  await contoh(page);
  await expect(utama(page)).toBeEnabled();
  await tempel(page, 'Ani\nAni\nBudi\nBudi');
  await expect(page.getByRole('list', { name: '4 baris perlu dipastikan' })).toBeVisible();
  await expect(page.getByLabel('Sudah saya periksa, tetap buat')).not.toBeChecked();
  await expect(utama(page)).toBeDisabled();
  await tempel(page, 'Nama\n' + 'Ani\n'.repeat(501));
  await expect(page.getByText('Ada 501 baris')).toBeVisible();
  for (const [n, b, pesan] of [['a.xls', Buffer.from('\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1', 'latin1'), 'Excel lama'], ['a.xlsx', xlsx({ A: [['Ani']] }).subarray(0, 700), 'rusak'], ['a.csv', Buffer.alloc(0), 'kosong'], ['a.csv', Buffer.alloc(5 * 1024 ** 2 + 1, 65), '5 MB']] as const) {
    await pilihFile(page, n, b);
    await expect(page.locator('.bk-l .bad')).toContainText(pesan);
    await expect(utama(page)).toHaveCount(0);
  }
});

test('500 nama selesai, dan Batal menghentikan', async ({ page }) => {
  await buka(page, URL);
  await tempel(page, Array.from({ length: 500 }, (_, i) => `Peserta ${i + 1}`).join('\n'));
  await siap(page, 500);
  await contoh(page);
  await page.getByRole('radio', { name: 'ZIP' }).check({ force: true });
  await utama(page).click();
  await page.getByRole('button', { name: 'Batal' }).click();
  await expect(page.getByText('Dibatalkan.')).toBeVisible();
  await expect(hasil(page)).toHaveCount(0);
  await page.getByRole('radio', { name: 'Satu PDF Satu halaman' }).check({ force: true });
  const t = Date.now();
  await buat(page);
  const r = await unduh(page, /^Unduh/);
  console.log(`500 sertifikat: ${Date.now() - t} ms, ${r.isi.length} byte`);
  expect((await PDFDocument.load(new Uint8Array(r.isi))).getPageCount()).toBe(500);
});

for (const w of [360, 768, 1440])
  test(`${w} px: semua bagian rapi dan lolos axe`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await buka(page, URL);
    await tempel(page, `Nama\tSebagai\nAni Lestari\tJuara 1\n李明\tPeserta\n${'Nama Sangat Panjang '.repeat(4)}\tPeserta\nAni Lestari\t`);
    await siap(page, 2);
    await expect(page.locator('.sm-p svg')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect((await new AxeBuilder({ page }).include('.tp').analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
  });

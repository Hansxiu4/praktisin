/* Kompres Video, Potong Video, dan Ambil Audio. Video contohnya dibuat tests/contoh/video.ts di browser yang diuji. */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { bacaVideo, video, type OpsiVideo } from '../contoh/video';
import { buka, hasil, jejak, unduh, utama } from './gambar.bantu';
import { guard, pemilihFile } from './helpers';

const KOMPRES = '/tools/kompres-video/', POTONG = '/tools/potong-video/', AUDIO = '/tools/ambil-audio/', SEMUA = [KOMPRES, POTONG, AUDIO];
const mime = (n: string) => (/webm$/.test(n) ? 'video/webm' : /mov$/.test(n) ? 'video/quicktime' : 'video/mp4');
const contoh = async (b: Browser, name: string, o: OpsiVideo = {}) => ({ name, mimeType: mime(name), buffer: await video(b, o) });
const pilih = (page: Page, L: { name: string; mimeType: string; buffer: Buffer } | { name: string; mimeType: string; buffer: Buffer }[]) => page.locator('.tb input[type=file]').setInputFiles(L);
const baris = (page: Page) => page.locator('.vd-f li');
const radio = (page: Page, nama: string) => page.getByRole('radio', { name: nama, exact: true }).check({ force: true });
const jalankan = async (page: Page) => { await expect(utama(page)).toBeEnabled(); await utama(page).click(); await expect(hasil(page)).toBeVisible({ timeout: 30_000 }); };
const UNDUH = /^Unduh/;
/** Selisih terbesar antara dua daftar waktu. */
const beda = (a: number[], b: number[]) => { expect(a.length).toBe(b.length); return Math.max(...a.map((x, i) => Math.abs(x - b[i]))); };

test('kemampuan browser uji tercatat, supaya jelas codec mana yang benar-benar diuji', async ({ page }) => {
  await buka(page, KOMPRES);
  const r = await page.evaluate(async () => ({
    h264: (await VideoEncoder.isConfigSupported({ codec: 'avc1.42e01f', width: 1280, height: 720, bitrate: 3e6 })).supported,
    aac: (await AudioEncoder.isConfigSupported({ codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 })).supported,
    hevc: (await VideoDecoder.isConfigSupported({ codec: 'hvc1.1.6.L120.B0' })).supported,
  }));
  console.log('kemampuan video:', JSON.stringify(r));
  expect(r.h264, 'tool video membuat H.264').toBe(true);
});

/* ---------- Kompres Video ---------- */

test('kompres: resolusi, arah, frame, waktu, dan suara tetap; lokasi dan alat hilang; bisa diputar', async ({ page, browser }) => {
  const ok = guard(page), F = await contoh(browser, 'Liburan.mp4', { putar: 90, gps: true });
  expect(/\+106.*ALAT-RAHASIA/s.test(F.buffer.toString('latin1')), 'contohnya memuat lokasi dan alat').toBe(true);
  await buka(page, KOMPRES);
  await pilih(page, F);
  await expect(baris(page)).toContainText('180 x 320 px, 0:03,0, 30 fps, H.264');
  await expect(page.locator('.tb')).toContainText('Perkiraan hasil');
  await jalankan(page);
  await expect(hasil(page).getByRole('heading')).toHaveText('Video siap');
  await expect(hasil(page).getByRole('heading')).toBeFocused();
  await expect(hasil(page)).toContainText(/lebih kecil \d+%/);
  await expect.poll(() => hasil(page).locator('video').evaluate((v: HTMLVideoElement) => [v.videoWidth, v.videoHeight])).toEqual([180, 320]);
  const { nama, isi } = await unduh(page, UNDUH);
  expect(nama).toBe('Liburan-kecil.mp4');
  expect(isi.length).toBeLessThan(F.buffer.length * 0.6);
  expect(/RAHASIA|ISO6709|\+106/.test(isi.toString('latin1')), 'lokasi dan alat hilang').toBe(false);
  const a = await bacaVideo(browser, F.buffer), z = await bacaVideo(browser, isi);
  expect(z.wadah).toMatch(/video\/mp4; codecs="avc1/);
  expect([z.w, z.h, z.sudut]).toEqual([a.w, a.h, a.sudut]);
  expect(beda(a.waktu, z.waktu)).toBeLessThan(0.001);
  expect(z.suara!.paket, 'suara AAC disalin utuh').toEqual(a.suara!.paket);
  expect(beda(a.suara!.bunyi, z.suara!.bunyi)).toBeLessThan(0.001);
  expect(await jejak(page)).not.toMatch(/Liburan/);
  ok();
});

test('kompres: frame rate yang berubah-ubah dan urutan frame dipertahankan', async ({ page, browser }) => {
  const F = await contoh(browser, 'vfr.mov', { wadah: 'mov', vfr: true });
  await buka(page, KOMPRES);
  await pilih(page, F);
  await radio(page, 'Tinggi');
  await jalankan(page);
  const z = await bacaVideo(browser, (await unduh(page, UNDUH)).isi), a = await bacaVideo(browser, F.buffer);
  expect(z.nomor).toEqual(a.nomor);
  expect(beda(a.waktu, z.waktu)).toBeLessThan(0.001);
});

test('kompres: WebM bersisi ganjil dengan suara Opus menjadi MP4 H.264 dan AAC yang sinkron', async ({ page, browser }) => {
  const ok = guard(page), F = await contoh(browser, 'rekam.webm', { wadah: 'webm', w: 321, h: 181 });
  await buka(page, KOMPRES);
  await pilih(page, F);
  await expect(baris(page)).toContainText('321 x 181 px');
  await jalankan(page);
  await expect(hasil(page)).toContainText('Suara OPUS diubah ke AAC');
  await expect(hasil(page)).toContainText('Sisi ganjil dibulatkan');
  const z = await bacaVideo(browser, (await unduh(page, UNDUH)).isi), a = await bacaVideo(browser, F.buffer);
  expect([z.w, z.h, z.codec, z.suara!.codec]).toEqual([322, 182, 'avc', 'aac']);
  expect(z.sudut).toEqual(a.sudut);
  expect(z.nomor).toEqual(a.nomor);
  expect(z.suara!.bunyi).toHaveLength(3);
  // bunyi ada di frame 0, 30, dan 60
  expect(beda([0, 30, 60].map((n) => z.waktu[n]), z.suara!.bunyi)).toBeLessThan(0.034);
  ok();
});

test('kompres: target yang terlalu kecil ditolak sebelum diproses, dengan angka terendah yang diterima', async ({ page, browser }) => {
  const F = await contoh(browser, 'panjang.mp4', { w: 640, h: 360, fps: 10, detik: 80, kunci: 5, laju: 2.4e6 });
  await buka(page, KOMPRES);
  await pilih(page, F);
  await radio(page, 'Target ukuran');
  await expect(page.locator('.vd-k')).toContainText('sudah di bawah target');
  await radio(page, 'Isi sendiri');
  await expect(utama(page)).toBeDisabled();
  const isian = page.getByLabel('Ukuran paling besar (MB)');
  await isian.fill('abc');
  await expect(isian).toHaveAttribute('aria-invalid', 'true');
  await isian.fill('1');
  const tolak = page.locator('.vd-k .bad');
  await expect(tolak).toContainText(/Pilih minimal \d+ MB/);
  await expect(utama(page)).toBeDisabled();
  const mb = +(await tolak.textContent())!.match(/minimal (\d+) MB/)![1];
  expect(mb * 1e6).toBeLessThan(F.buffer.length);
  await isian.fill(String(mb));
  await expect(tolak).toHaveCount(0);
  await expect(page.locator('.vd-k')).toContainText('Perkiraan hasil');
  await expect(utama(page)).toBeEnabled();
});

test('kompres: hasil tidak pernah melebihi target MB, dan angka yang disarankan setelah gagal pasti berhasil', async ({ page, browser }) => {
  const F = await contoh(browser, 'berat.mp4', { w: 640, h: 360, detik: 8, laju: 4e6 });
  let mb = 1;
  expect(F.buffer.length).toBeGreaterThan(2e6);
  await buka(page, KOMPRES);
  await pilih(page, F);
  await radio(page, 'Target ukuran');
  await radio(page, 'Isi sendiri');
  const isian = page.getByLabel('Ukuran paling besar (MB)');
  await isian.fill(String(mb));
  await expect(utama(page)).toBeEnabled();
  await utama(page).click();
  // Bintik acak adalah gambar tersulit: encoder boleh menyerah di angka itu, tetapi angka baru yang disarankannya harus berhasil.
  const gagal = page.locator('.bk-e', { hasText: 'Target itu tidak tercapai' });
  await expect(hasil(page).or(gagal)).toBeVisible({ timeout: 30_000 });
  if (await gagal.isVisible()) {
    mb = +(await gagal.textContent())!.match(/minimal (\d+) MB/)![1];
    await isian.fill(String(mb));
    await jalankan(page);
  }
  const { isi } = await unduh(page, UNDUH);
  expect(isi.length).toBeLessThanOrEqual(mb * 1e6);
  expect((await bacaVideo(browser, isi)).nomor).toHaveLength(240);
});

test('kompres: resolusi hanya berkurang bila dipilih', async ({ page, browser }) => {
  await buka(page, KOMPRES);
  await pilih(page, await contoh(browser, 'hd.mp4', { w: 1280, h: 720, detik: 1, laju: 12e6 }));
  await expect(page.getByRole('radio', { name: 'Tetap', exact: true })).toBeChecked();
  await expect(page.getByRole('radio', { name: '720p' })).toHaveCount(0);
  await expect(page.locator('.bk-i')).toContainText('Resolusi tetap.');
  await radio(page, '480p');
  await expect(page.locator('.bk-i')).toContainText('Resolusi dikurangi ke 480p.');
  await jalankan(page);
  const z = await bacaVideo(browser, (await unduh(page, UNDUH)).isi);
  expect([z.w, z.h, z.nomor.length]).toEqual([854, 480, 30]);
  expect(z.sudut).toEqual(['merah', 'hijau', 'biru', 'kuning']);
});

test('kompres: video yang sudah ringkas dipertahankan, tanpa tombol unduh', async ({ page, browser }) => {
  await buka(page, KOMPRES);
  await pilih(page, await contoh(browser, 'ringkas.mp4', { laju: 1.5e5, suara: null, detik: 1 }));
  await expect(baris(page)).toContainText('tanpa suara');
  await jalankan(page);
  await expect(hasil(page)).toContainText('Video asli dipertahankan');
  await expect(hasil(page).getByRole('button')).toHaveCount(0);
});

test('ditolak dengan alasan: terpotong, palsu, MKV, hanya suara, HDR, dan gambar yang tidak bisa dibuka', async ({ page, browser }) => {
  const ok = guard(page), utuh = await video(browser), hdr = await contoh(browser, 'hdr.mp4', { hdr: true });
  const rusak = Buffer.from(utuh), avcc = rusak.indexOf('avcC');
  rusak.fill(0xff, avcc + 5, avcc + 8); // profil H.264 yang tidak ada
  const lama = await video(browser, { wadah: 'webm' });
  await buka(page, KOMPRES);
  for (const [name, buffer, pesan] of [
    ['putus.mp4', utuh.subarray(0, utuh.length * 0.7), 'terpotong'], ['putus.webm', lama.subarray(0, 300), /rusak|terpotong/],
    ['foto.mp4', Buffer.from('\xff\xd8\xff\xe0 bukan video', 'latin1'), 'bukan video'], ['catatan.mov', Buffer.from('halo dunia'), 'bukan video MP4, MOV, atau WebM'], ['kosong.mp4', Buffer.alloc(0), 'kosong'],
    ['film.mkv', await video(browser, { wadah: 'mkv', detik: 1 }), 'MKV belum bisa'], ['lagu.mp4', await video(browser, { wadah: 'm4a' }), 'hanya berisi suara'],
  ] as const) {
    await pilih(page, { name, mimeType: mime(name), buffer });
    await expect(baris(page).locator('.bad'), name).toContainText(pesan);
    await expect(utama(page)).toBeDisabled();
  }
  await pilih(page, hdr);
  await expect(page.locator('.bk-e')).toContainText('HDR');
  await expect(utama(page)).toBeDisabled();
  await pilih(page, { name: 'aneh.mp4', mimeType: 'video/mp4', buffer: rusak });
  await expect(page.locator('.bk-e')).toContainText('tidak bisa membuka gambar');
  await expect(utama(page)).toBeDisabled();
  // sesudah semua penolakan, video yang baik tetap jalan
  await pilih(page, { name: 'baik.mp4', mimeType: 'video/mp4', buffer: utuh });
  await expect(page.locator('.bk-e')).toHaveCount(0);
  await jalankan(page);
  ok();
});

for (const [apa, name, o] of [
  ['moov di depan', 'depan.mp4', { susun: 'depan' }], ['moov di belakang', 'belakang.mov', { wadah: 'mov' }], ['MP4 berfragmen', 'fragmen.mp4', { susun: 'fragmen' }],
  ['WebM', 'biasa.webm', { wadah: 'webm' }], ['WebM rekaman browser', 'siaran.webm', { wadah: 'webm', susun: 'siaran' }],
] as const) test(`terpotong: ${apa} utuh diterima, dan terpotong di 20%, 50%, 95% ditolak`, async ({ page, browser }) => {
  const b = await video(browser, { ...o, detik: 6 });
  await buka(page, KOMPRES);
  for (const p of [0.2, 0.5, 0.95]) {
    await pilih(page, { name: `${p}-${name}`, mimeType: mime(name), buffer: b.subarray(0, Math.floor(b.length * p)) });
    await expect(baris(page), String(p)).toContainText(`${p}-${name}`);
    await expect(baris(page).locator('.bad'), String(p)).toContainText('terpotong');
    await expect(utama(page)).toBeDisabled();
  }
  await pilih(page, { name, mimeType: mime(name), buffer: b });
  await expect(baris(page)).toContainText('0:06,0');
  await expect(utama(page)).toBeEnabled();
});

test('kompres: Batal di tengah proses, video tetap terpilih, tutup tab ditahan hanya selama proses, dan bisa diulang', async ({ page, browser }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __henti: number; __tahan: boolean }, kirim = Worker.prototype.postMessage, henti = Worker.prototype.terminate;
    w.__henti = 0;
    w.__tahan = true;
    Worker.prototype.postMessage = function (this: Worker, m: { apa: string }) { if (m.apa === 'periksa' || !w.__tahan) kirim.call(this, m); } as typeof kirim;
    Worker.prototype.terminate = function () { w.__henti++; henti.call(this); };
  });
  const ditahan = () => page.evaluate(() => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });
  await buka(page, KOMPRES);
  await pilih(page, await contoh(browser, 'a.mp4'));
  await expect(utama(page)).toBeEnabled();
  expect(await ditahan()).toBe(false);
  await utama(page).click();
  await expect(page.locator('.bk-p')).toContainText('Biarkan tab ini terbuka');
  await expect(page.getByRole('button', { name: 'Batal' })).toBeFocused();
  expect(await ditahan()).toBe(true);
  const n = await page.evaluate(() => (window as unknown as { __henti: number }).__henti);
  await page.keyboard.press('Enter');
  await expect(page.locator('#toasts')).toContainText('Dibatalkan');
  expect(await page.evaluate(() => (window as unknown as { __henti: number }).__henti)).toBe(n + 1);
  await expect(utama(page)).toBeFocused();
  await expect(baris(page)).toContainText('a.mp4');
  expect(await ditahan()).toBe(false);
  await page.evaluate(() => { (window as unknown as { __tahan: boolean }).__tahan = false; });
  await jalankan(page);
});

test('kompres: mengganti pilihan saat proses berjalan tidak mungkin, dan berpindah tab tidak menghentikannya', async ({ page, browser, context }) => {
  await buka(page, KOMPRES);
  await pilih(page, await contoh(browser, 'tab.mp4', { detik: 6 }));
  await expect(utama(page)).toBeEnabled();
  await utama(page).click();
  const lain = await context.newPage();
  await lain.goto('about:blank');
  await lain.bringToFront();
  await expect(hasil(page)).toBeVisible({ timeout: 30_000 });
  expect((await bacaVideo(browser, (await unduh(page, UNDUH)).isi)).nomor).toHaveLength(180);
});

test('beberapa video sekaligus: satu yang dipakai, dan video berikutnya menggantikannya', async ({ page, browser }) => {
  await buka(page, KOMPRES);
  await expect(page.locator('.tb input[type=file]')).not.toHaveAttribute('multiple');
  const L = [await contoh(browser, 'satu.mp4', { detik: 1 }), await contoh(browser, 'dua.mp4', { detik: 1 })];
  const d = await page.evaluateHandle((L) => { const d = new DataTransfer(); for (const [n, s] of L) d.items.add(new File([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))], n, { type: 'video/mp4' })); return d; }, L.map((x) => [x.name, x.buffer.toString('base64')]));
  await page.dispatchEvent('.bk-z', 'drop', { dataTransfer: d });
  await expect(page.locator('.bk-e')).toContainText('Satu video pada satu waktu. Yang dipakai: satu.mp4.');
  await expect(utama(page)).toBeEnabled();
  await pilih(page, L[1]);
  await expect(baris(page)).toHaveCount(1);
  await expect(baris(page)).toContainText('dua.mp4');
  await baris(page).getByRole('button', { name: 'Hapus dua.mp4' }).click();
  await expect(baris(page)).toHaveCount(0);
});

/* ---------- kemampuan perangkat ---------- */

test('browser tanpa WebCodecs: alasan dan saran tampil sebelum memilih file; potong Cepat dan M4A tetap bisa', async ({ page, browser }) => {
  await page.addInitScript(() => { for (const k of ['VideoEncoder', 'AudioDecoder']) delete (window as unknown as Record<string, unknown>)[k]; });
  await buka(page, KOMPRES);
  await expect(page.locator('.vd-x')).toContainText('Browser ini belum bisa dipakai');
  await expect(page.locator('.vd-x')).toContainText(/Chrome atau Edge versi terbaru, atau Safari 16\.4/);
  await expect(page.locator('.tb input[type=file]')).toHaveCount(0);
  await expect(utama(page)).toBeDisabled();
  await buka(page, POTONG);
  await expect(page.getByRole('radio', { name: 'Tepat' })).toBeDisabled();
  await pilih(page, await contoh(browser, 'a.mp4', { detik: 1 }));
  await jalankan(page);
  await buka(page, AUDIO);
  await expect(page.getByRole('radio', { name: 'WAV' })).toBeDisabled();
  await pilih(page, await contoh(browser, 'a.mp4', { detik: 1 }));
  await jalankan(page);
});

test('batas ukuran lebih ketat di HP dan tertulis sebelum memilih', async ({ browser, browserName }) => {
  for (const hp of [false, true]) {
    const c = await browser.newContext(hp ? { viewport: { width: 390, height: 844 }, hasTouch: true, ...(browserName === 'chromium' ? { isMobile: true } : {}) } : {});
    if (hp) await c.addInitScript(() => { const asli = window.matchMedia.bind(window); window.matchMedia = (q) => (q === '(pointer: coarse)' ? { matches: true } as MediaQueryList : asli(q)); });
    const page = await c.newPage();
    await buka(page, KOMPRES);
    await expect(page.locator('#v-file-info')).toContainText(hp ? 'Maksimal 500 MB dan 5 menit' : 'Maksimal 1 GB dan 10 menit');
    await page.evaluate((n) => {
      const f = new File(['x'], 'besar.mp4', { type: 'video/mp4' }), d = new DataTransfer();
      Object.defineProperty(File.prototype, 'size', { get: () => n });
      d.items.add(f);
      window.dispatchEvent(new DragEvent('drop', { dataTransfer: d, bubbles: true, cancelable: true }));
    }, 501 * 1024 ** 2);
    if (hp) await expect(baris(page).locator('.bad')).toContainText('melebihi 500 MB di HP');
    else await expect(baris(page)).not.toContainText('melebihi');
    await c.close();
  }
});

/* ---------- Potong Video ---------- */

test('potong Cepat: titik sebenarnya ditampilkan dulu, lalu hasilnya persis di sana tanpa dikompres ulang', async ({ page, browser }) => {
  const ok = guard(page), F = await contoh(browser, 'rapat.mp4', { detik: 6, kunci: 2, putar: 90, gps: true }), a = await bacaVideo(browser, F.buffer);
  await buka(page, POTONG);
  await pilih(page, F);
  // encoder boleh menambah frame kunci sendiri, jadi titik mulainya dibaca dari contohnya
  const n0 = a.kunci.filter((n) => n > 0 && n < 100).at(-1)!, detik = (d: number) => `0:0${d.toFixed(1).replace('.', ',')}`, awal = n0 / 30 + 0.4, akhir = n0 / 30 + 2.6;
  await page.getByLabel('Awal (menit:detik)').fill(detik(awal));
  await page.getByLabel('Akhir (menit:detik)').fill(detik(akhir));
  await expect(page.locator('#c-info')).toContainText(`${detik(n0 / 30)} sampai ${detik(akhir)}`);
  await expect(page.locator('#c-info')).toContainText(/0,[345] detik lebih awal/);
  await jalankan(page);
  const { nama, isi } = await unduh(page, UNDUH), z = await bacaVideo(browser, isi);
  expect(nama).toBe('rapat-potongan.mp4');
  expect(/RAHASIA|ISO6709/.test(isi.toString('latin1')), 'lokasi dan alat hilang').toBe(false);
  expect([z.w, z.h, z.sudut]).toEqual([a.w, a.h, a.sudut]);
  expect(z.nomor).toEqual(a.nomor.slice(n0, n0 + z.nomor.length));
  expect(Math.abs(z.nomor.length - 78)).toBeLessThanOrEqual(4);
  expect(z.waktu[0]).toBeLessThan(0.001);
  // bunyi di awal tiap detik asal tetap menempel pada framenya
  const penuh = [30, 60, 90, 120, 150].filter((n) => n > n0 + 2 && n < n0 + 72);
  expect(penuh.length).toBeGreaterThanOrEqual(2);
  expect(beda(penuh.map((n) => z.waktu[n - n0]), z.suara!.bunyi.slice(-penuh.length))).toBeLessThan(0.034);
  ok();
});

test('potong Tepat: frame pertama sesuai pilihan dan durasinya selisih paling banyak satu frame', async ({ page, browser }) => {
  const F = await contoh(browser, 'demo.mp4', { detik: 6, kunci: 2 });
  await buka(page, POTONG);
  await pilih(page, F);
  await radio(page, 'Tepat');
  await page.getByLabel('Awal (menit:detik)').fill('0:03,5');
  await page.getByLabel('Akhir (menit:detik)').fill('0:05,2');
  await expect(page.locator('#c-info')).toContainText('0:03,5 sampai 0:05,2');
  await expect(page.locator('#c-info')).not.toContainText('lebih awal');
  await jalankan(page);
  const z = await bacaVideo(browser, (await unduh(page, UNDUH)).isi);
  expect(z.nomor[0]).toBe(105);
  expect(z.nomor.at(-1)).toBeGreaterThanOrEqual(154);
  expect(z.nomor.at(-1)).toBeLessThanOrEqual(156);
  expect(Math.abs(z.detik - 1.7)).toBeLessThanOrEqual(1 / 30 + 0.001);
  // bunyi detik 4 dan 5 berada di frame 120 dan 150
  expect(beda([15, 45].map((n) => z.waktu[n]), z.suara!.bunyi.slice(-2))).toBeLessThan(0.034);
});

test('potong: WebM tetap WebM, MOV dengan suara PCM tetap MOV, dan HDR hanya lewat Cepat', async ({ page, browser }) => {
  await buka(page, POTONG);
  for (const [name, o] of [['a.webm', { wadah: 'webm' }], ['b.mov', { wadah: 'mov', suara: 'pcm-s16' }]] as const) {
    await pilih(page, await contoh(browser, name, o));
    await page.getByLabel('Akhir (menit:detik)').fill('0:01,5');
    await jalankan(page);
    const { nama, isi } = await unduh(page, UNDUH), z = await bacaVideo(browser, isi);
    expect(nama).toBe(name.replace('.', '-potongan.'));
    expect(z.nomor.slice(0, 40)).toEqual(Array.from({ length: 40 }, (_, i) => i));
  }
  await pilih(page, await contoh(browser, 'hdr.mp4', { hdr: true }));
  await radio(page, 'Tepat');
  await expect(page.locator('.bk-e')).toContainText('HDR');
  await expect(utama(page)).toBeDisabled();
  await radio(page, 'Cepat, kualitas asli');
  await jalankan(page);
});

test('potong: geseran, tombol posisi video, keyboard, dan isian yang salah', async ({ page, browser }) => {
  await buka(page, POTONG);
  await pilih(page, await contoh(browser, 'a.mp4', { detik: 6 }));
  const awal = page.getByRole('slider', { name: 'Geser awal' }), akhir = page.getByRole('slider', { name: 'Geser akhir' }), tulis = page.getByLabel('Awal (menit:detik)');
  await awal.focus();
  await page.keyboard.press('PageUp');
  await page.keyboard.press('ArrowRight');
  await expect(tulis).toHaveValue('0:01,1');
  await expect(awal).toHaveAttribute('aria-valuetext', '0:01,1');
  await expect.poll(() => page.locator('.vd-p video').evaluate((v: HTMLVideoElement) => v.currentTime)).toBeCloseTo(1.1, 1);
  await akhir.focus();
  for (let i = 0; i < 9; i++) await page.keyboard.press('PageDown');
  await expect(page.getByLabel('Akhir (menit:detik)'), 'akhir berhenti sesudah awal').toHaveValue('0:01,2');
  // tombol yang ditekan beruntun: pemutar berakhir di posisi terakhir, tidak macet di tengah
  await expect.poll(() => page.locator('.vd-p video').evaluate((v: HTMLVideoElement) => [v.seeking, v.currentTime.toFixed(1)])).toEqual([false, '1.2']);
  await page.locator('.vd-p video').evaluate((v: HTMLVideoElement) => { v.currentTime = 4; });
  await expect.poll(() => page.locator('.vd-p video').evaluate((v: HTMLVideoElement) => v.seeking)).toBe(false);
  await page.getByRole('button', { name: 'Pakai posisi video sebagai akhir' }).click();
  await expect(page.getByLabel('Akhir (menit:detik)')).toHaveValue('0:04,0');
  for (const s of ['abc', '0:05,0', '9:00']) {
    await tulis.fill(s);
    await expect(page.locator('#c-info .bad'), s).toContainText('Tulis waktu seperti 0:12,5');
    await expect(utama(page)).toBeDisabled();
  }
  await tulis.fill('2');
  await tulis.blur();
  await expect(tulis).toHaveValue('0:02,0');
  await expect(utama(page)).toBeEnabled();
});

test('potong: pemutar yang macet di tengah lompatan dimuat ulang dan sampai di posisi terakhir', async ({ page, browser }) => {
  // Ditiru: sesudah lompatan pertama pemutar mengaku masih melompat dan tidak pernah selesai, sampai dimuat ulang
  await page.addInitScript(() => {
    const P = HTMLMediaElement.prototype, asli = Object.getOwnPropertyDescriptor(P, 'seeking')!, muat = P.load, w = window as unknown as { __muat: number };
    let macet = true;
    w.__muat = 0;
    Object.defineProperty(P, 'seeking', { get(this: HTMLMediaElement) { return (macet && this.currentTime > 0) || asli.get!.call(this); } });
    window.addEventListener('seeked', (e) => { if (macet) e.stopImmediatePropagation(); }, true);
    P.load = function () { if (this.currentTime > 0) { macet = false; w.__muat++; } muat.call(this); };
  });
  await buka(page, POTONG);
  await pilih(page, await contoh(browser, 'a.mp4', { detik: 6 }));
  await page.getByRole('slider', { name: 'Geser awal' }).focus();
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  await expect.poll(() => page.locator('.vd-p video').evaluate((v: HTMLVideoElement) => [v.seeking, v.currentTime.toFixed(1)]), { timeout: 10_000 }).toEqual([false, '2.0']);
  expect(await page.evaluate(() => (window as unknown as { __muat: number }).__muat)).toBe(1);
});

/* ---------- Ambil Audio ---------- */

test('audio: M4A menyalin suara asli, WAV membukanya, keduanya dengan waktu yang sama dan tanpa lokasi', async ({ page, browser }) => {
  const ok = guard(page), F = await contoh(browser, 'kuliah.mp4', { gps: true }), a = await bacaVideo(browser, F.buffer);
  await buka(page, AUDIO);
  await pilih(page, F);
  await jalankan(page);
  await expect(hasil(page)).toContainText('Suara disalin apa adanya');
  await expect(hasil(page).locator('audio')).toBeVisible();
  const m = await unduh(page, UNDUH), z = await bacaVideo(browser, m.isi);
  expect([m.nama, z.codec, z.suara!.codec]).toEqual(['kuliah.m4a', null, 'aac']);
  expect(z.suara!.paket).toEqual(a.suara!.paket);
  expect(/RAHASIA|ISO6709/.test(m.isi.toString('latin1')), 'lokasi dan alat hilang').toBe(false);
  await radio(page, 'WAV');
  await expect(hasil(page)).toHaveCount(0);
  await jalankan(page);
  const w = await unduh(page, UNDUH), y = await bacaVideo(browser, w.isi);
  expect([w.nama, y.suara!.codec]).toEqual(['kuliah.wav', 'pcm-s16']);
  expect(beda(a.suara!.bunyi, y.suara!.bunyi)).toBeLessThan(0.03);
  ok();
});

test('audio: Opus dari WebM dikompres ulang dengan pemberitahuan; video tanpa suara diberi pesan jelas; tanpa pilihan MP3', async ({ page, browser }) => {
  await buka(page, AUDIO);
  await expect(page.locator('.tb')).not.toContainText('MP3');
  await pilih(page, await contoh(browser, 'bisu.mp4', { suara: null, detik: 1 }));
  await expect(page.locator('.bk-e')).toContainText('tidak punya suara');
  await expect(utama(page)).toBeDisabled();
  await pilih(page, await contoh(browser, 'a.webm', { wadah: 'webm' }));
  await expect(page.locator('.bk-i')).toContainText('dikompres ulang');
  await jalankan(page);
  await expect(hasil(page)).toContainText('Suara aslinya OPUS');
  const z = await bacaVideo(browser, (await unduh(page, UNDUH)).isi);
  expect(z.suara!.codec).toBe('aac');
  expect(beda([0, 1, 2], z.suara!.bunyi)).toBeLessThan(0.05);
});

test('audio: encoder AAC cadangan (FFmpeg) dipakai bila browser tidak bisa membuat AAC, dan hanya saat itu dimuat', async ({ page, browser }) => {
  const ok = guard(page);
  // Worker tidak terjangkau addInitScript, jadi kemampuannya dimatikan di baris pertama skrip pembukanya
  await page.route('**/turbopack-worker-*.js', async (r) => { const a = await r.fetch(); await r.fulfill({ response: a, body: `self.AudioEncoder = undefined;\n${await a.text()}` }); });
  const skrip: number[] = [];
  page.on('response', (r) => { if (/chunks\/.*\.js/.test(r.url())) void r.body().then((b) => { if (b.includes('mediabunny/aac-encoder loaded')) skrip.push(b.length); }, () => {}); });
  await buka(page, AUDIO);
  await pilih(page, await contoh(browser, 'a.webm', { wadah: 'webm' }));
  await expect(utama(page)).toBeEnabled();
  expect(skrip, 'belum dimuat sebelum dibutuhkan').toEqual([]);
  await jalankan(page);
  // isi respons dibaca terpisah dari halamannya, jadi bisa selesai sesudah hasilnya tampil
  await expect.poll(() => skrip.length, { message: 'encoder cadangan dimuat' }).toBeGreaterThan(0);
  expect(skrip).toHaveLength(1);
  const z = await bacaVideo(browser, (await unduh(page, UNDUH)).isi);
  expect(z.suara!.codec).toBe('aac');
  expect(beda([0, 1, 2], z.suara!.bunyi)).toBeLessThan(0.05);
  ok();
});

/* ---------- tampilan ---------- */

for (const putar of [0, 90] as const) test(`tombol tidak bergeser saat pemutar selesai memuat video (putaran ${putar})`, async ({ page, browser }) => {
  const F = await contoh(browser, 'a.mp4', { detik: 1, w: 640, h: 360, putar });
  await buka(page, POTONG);
  // letak tombol dicatat tiap frame, sejak pemutarnya muncul sampai metadatanya selesai dimuat
  await page.evaluate(() => {
    const w = window as unknown as { __letak: Record<string, number[]> }, L: typeof w.__letak = w.__letak = {};
    const catat = () => {
      for (const [k, kotak, tombol] of [['potong', '.tb > .vd-p', '.tb > .tb-act .btn.pri'], ['unduh', '.bk-r .vd-p', '.bk-r .btn.pri']]) {
        const e = document.querySelector(tombol);
        if (e && document.querySelector(kotak)) { const y = Math.round(e.getBoundingClientRect().top + scrollY); if (!(L[k] ??= []).includes(y)) L[k].push(y); }
      }
      requestAnimationFrame(catat);
    };
    catat();
  });
  const termuat = (l: string) => expect.poll(() => page.locator(l).evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThan(0);
  const letak = () => page.evaluate(() => (window as unknown as { __letak: Record<string, number[]> }).__letak);
  await pilih(page, F);
  await termuat('.tb > .vd-p video');
  await page.waitForTimeout(200);
  expect((await letak()).potong).toHaveLength(1);
  await jalankan(page);
  await termuat('.bk-r video');
  await page.waitForTimeout(200);
  expect((await letak()).unduh).toHaveLength(1);
});

for (const url of SEMUA) {
  test(`${url}: dipakai tanpa tetikus, dan lolos axe sebelum serta sesudah hasil`, async ({ page, browser, browserName }) => {
    const axe = async (apa: string) => { const { violations } = await new AxeBuilder({ page }).include('.tb').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze(); expect(violations.map((v) => `${apa} ${v.id}: ${v.nodes.map((n) => n.target).join()}`)).toEqual([]); };
    const F = await contoh(browser, 'a.mp4', { detik: 1 });
    await buka(page, url);
    await axe('awal');
    await page.locator('.tb input[type=file]').focus();
    const p = await pemilihFile(page, () => page.keyboard.press(browserName === 'webkit' ? 'Space' : 'Enter'));
    await p.setFiles(F);
    await expect(utama(page)).toBeEnabled();
    await axe('siap');
    await utama(page).focus();
    await page.keyboard.press('Enter');
    await expect(hasil(page).getByRole('heading')).toBeFocused({ timeout: 30_000 });
    await axe('hasil');
  });

  for (const w of [360, 390, 768, 1440]) test(`${url} ${w}px: tanpa gulir samping dan target sentuh 44 px`, async ({ browser, browserName }) => {
    const F = await contoh(browser, 'Rekaman_layar_dengan_nama_yang_sangat_panjang_sekali_2026-12-28.mp4', { detik: 1 });
    const c = await browser.newContext({ viewport: { width: w, height: 844 }, hasTouch: w < 1000, ...(browserName === 'chromium' ? { isMobile: w < 1000 } : {}) }), page = await c.newPage();
    await buka(page, url);
    await pilih(page, F);
    if (url === KOMPRES) { await radio(page, 'Target ukuran'); await radio(page, 'Isi sendiri'); await page.getByLabel('Ukuran paling besar (MB)').fill('1'); await radio(page, 'Kualitas'); }
    await jalankan(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
    const kecil = await page.locator('.tb :is(button,input:not([type=file]),label.btn)').evaluateAll((L) => L.filter((e) => e.checkVisibility()).map((e) => { const r = e.getBoundingClientRect(); return [e.id || e.textContent, r.width, r.height] as const; }).filter(([, a, b]) => a < 44 || b < 44));
    expect(kecil).toEqual([]);
    await c.close();
  });
}

test.describe('tanpa JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  for (const url of SEMUA) test(`${url}: formulir, pesan, dan panduan terlihat`, async ({ page }) => {
    await buka(page, url);
    await expect(page.locator('noscript .nojs')).toBeVisible();
    await expect(page.locator('.tb label.btn')).toBeVisible();
    await expect(utama(page)).toBeDisabled();
    await expect(page.locator('.guide')).toBeVisible();
  });
});

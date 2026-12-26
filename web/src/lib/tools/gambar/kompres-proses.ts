/* Mengompres satu gambar di Worker. Resolusi tetap kecuali `skala` diisi, yaitu setelah pengguna memilihnya. */
import { GalatFile, type JenisGambar } from './jenis';
import { kodekan, lepas, lukis, MAKS_SISI_JPG, perkecil, periksaHasil, TIDAK_SANGGUP, TIPE, type Kanvas } from './kanvas';
import { cariKualitas, cariSkala, denganOrientasi, KUALITAS, TERENDAH, WARNA_PNG } from './kompres';
import type { Gambar } from './periksa';
import { bacaPng, type Png } from './png';
import { kecilkanPng } from './png-kecil';
import { tembus, type HasilUbah } from './proses';
import type { Mutu } from './target';

export interface OpsiKompres {
  format: 'tetap' | 'jpg' | 'webp';
  mutu: Mutu;
  /** batas byte; null berarti memakai `mutu` */
  target: number | null;
  /** warna untuk bagian transparan bila menjadi JPG; null berarti gambar transparan tetap pada jenis aslinya */
  latar: string | null;
}
interface Satu {
  blob: Blob; jenis: JenisGambar; w: number; h: number; catatan: string;
  /** target tidak tercapai; `skala` adalah pengurangan resolusi yang terbukti mencapainya, null bila tidak ada */
  kurang?: { skala: number | null; w: number; h: number };
}
export interface HasilKompres extends HasilUbah, Satu { catatan: string; no: number }

const NAMA = { jpg: 'JPG', png: 'PNG', webp: 'WebP' };
const MAKS_SISI_WEBP = 16383;
const tidakSanggup = () => new GalatFile(TIDAK_SANGGUP);

const enkode = async (k: Kanvas, ke: JenisGambar, q?: number): Promise<Blob> => {
  const b = await kodekan(k, TIPE[ke], q);
  if (b && ke === 'webp' && b.type !== TIPE.webp) throw new GalatFile('Browser ini belum bisa membuat WebP. Pilih hasil JPG.');
  if (!b) throw tidakSanggup();
  return b;
};

/** Pastikan PNG buatan sendiri bisa dibuka browser pada ukuran yang benar. */
const periksaPng = async (b: Blob, w: number, h: number) => {
  const m = await createImageBitmap(b).catch(() => { throw new GalatFile('Hasilnya tidak bisa dibuka lagi, jadi tidak disimpan. Coba lagi dengan lebih sedikit file.'); });
  const cocok = m.width * m.height === w * h && Math.max(m.width, m.height) === Math.max(w, h);
  m.close();
  if (!cocok) throw tidakSanggup();
};

export const kompresSatu = async (g: Gambar, o: OpsiKompres, skala?: number): Promise<Satu> => {
  const asal = g.jenis as JenisGambar, adaTembus = tembus(g), biar = o.format === 'jpg' && asal !== 'jpg' && adaTembus && !o.latar;
  const ke = o.format === 'tetap' || biar ? asal : o.format, latar = ke === 'jpg' ? o.latar ?? '#ffffff' : undefined;
  const asli = new Blob(denganOrientasi(g), { type: TIPE[asal] }), { target } = o;
  const catatan = [biar && `Gambar ini tetap ${NAMA[asal]} karena ada bagian transparan.`];
  const jadi = (blob: Blob, jenis: JenisGambar, w = g.w, h = g.h, kurang?: Satu['kurang']): Satu => ({ blob, jenis, w, h, kurang, catatan: catatan.filter(Boolean).join(' ') });
  if (!skala && target && ke === asal && asli.size <= target) {
    catatan.push('Ukurannya sudah di bawah target, jadi gambarnya tidak dikompres ulang.');
    return jadi(asli, asal);
  }
  if (Math.max(g.w, g.h) * (skala ?? 1) > (ke === 'webp' ? MAKS_SISI_WEBP : ke === 'jpg' ? MAKS_SISI_JPG : Infinity)) throw new GalatFile(`Sisi gambar terlalu panjang untuk format ${NAMA[ke]}. Pilih format lain.`);

  /* Canvas hanya dibuat bila perlu: PNG dengan resolusi tetap ditulis langsung dari pikselnya. */
  let penuh: Kanvas | null = null, p3 = false;
  const kanvas = async (): Promise<Kanvas> => {
    if (penuh) return penuh;
    penuh = await lukis(g, g.lebar, latar);
    p3 = g.lebar;
    if (p3 && !await periksaHasil(await enkode(penuh, ke, TERENDAH), ke, g.w, g.h)) {
      lepas(penuh);
      penuh = await lukis(g, false, latar);
      p3 = false;
      catatan.push('Warna disesuaikan ke sRGB karena browser ini tidak bisa menyimpan profil warna aslinya.');
    }
    return penuh;
  };
  const ukuranBaru = (s: number) => [Math.max(1, Math.round(g.w * s)), Math.max(1, Math.round(g.h * s))];
  /** Kecilkan ke skala s, pakai, lalu lepaskan. */
  const padaSkala = async <T>(s: number, f: (k: Kanvas) => Promise<T>): Promise<T> => {
    const [lw, lh] = ukuranBaru(s), k = perkecil(await kanvas(), lw, lh, p3);
    try { return await f(k); } finally { lepas(k); }
  };
  const pngDari = async (k: Kanvas): Promise<Png> => bacaPng(new Uint8Array(await (await enkode(k, 'png')).arrayBuffer()));
  const pngSusut = (p: Png, warna?: number) => { const r = kecilkanPng(p, warna); return { blob: new Blob(r.bagian, { type: TIPE.png }), warna: r.susut ? warna : undefined }; };

  try {
    const [w, h] = skala ? ukuranBaru(skala) : [g.w, g.h];
    let blob: Blob, cukup = true, terkecil: (k: Kanvas) => Promise<number>;
    if (ke === 'png') {
      const p = skala ? await padaSkala(skala, pngDari) : g.png!;
      let r = pngSusut(p, target ? undefined : WARNA_PNG[o.mutu]);
      if (target) for (const n of [256, 128, 64]) { if (r.blob.size <= target) break; const x = pngSusut(p, n); if (x.blob.size < r.blob.size) r = x; }
      else if (r.warna && r.blob.size >= asli.size) r = pngSusut(p); // gambar bergradasi halus kadang lebih kecil bila utuh
      blob = r.blob;
      cukup = !target || blob.size <= target;
      if (r.warna) catatan.push(`Warnanya dikurangi menjadi ${r.warna}, jadi gradasi halus bisa berubah.`);
      if (r.warna && g.png?.bit === 16) catatan.push('Warna 16 bit menjadi 8 bit.');
      terkecil = async (k) => pngSusut(await pngDari(k), 64).blob.size;
      await periksaPng(blob, w, h);
    } else {
      const buat = async (k: Kanvas) => (target ? cariKualitas((q) => enkode(k, ke, q), target) : { blob: await enkode(k, ke, KUALITAS[o.mutu]), cukup: true });
      ({ blob, cukup } = skala ? await padaSkala(skala, buat) : await buat(await kanvas()));
      if (g.png?.bit === 16) catatan.push('Warna 16 bit menjadi 8 bit.');
      terkecil = async (k) => (await enkode(k, ke, TERENDAH)).size;
      await periksaHasil(blob, ke, w, h);
    }
    if (skala) {
      catatan.push(`Resolusi dikurangi atas pilihanmu dari ${g.w.toLocaleString('id-ID')} x ${g.h.toLocaleString('id-ID')} px.`);
      return jadi(blob, ke, w, h);
    }
    let kurang: Satu['kurang'];
    if (!cukup) {
      const s = await cariSkala(target!, blob.size, Math.max(w, h), (x) => padaSkala(x, terkecil)), [lw, lh] = ukuranBaru(s ?? 1);
      kurang = { skala: s, w: lw, h: lh };
    }
    if (blob.size < asli.size) return jadi(blob, ke, w, h, kurang);
    catatan.length = 0; // keterangan di atas tentang hasil yang tidak dipakai
    catatan.push('Hasil kompres tidak lebih kecil, jadi gambar aslinya dipertahankan. Hanya metadatanya yang dibuang.');
    return jadi(asli, asal, w, h, kurang);
  } finally {
    if (penuh) lepas(penuh);
  }
};

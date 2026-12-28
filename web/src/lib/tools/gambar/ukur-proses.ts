/* Ubah Ukuran Gambar dan Pas Foto di Worker: potong pada resolusi asli dulu, baru diubah ukurannya. */
import { setJpegDpi } from '@/lib/export/bytes';
import { BATAS } from './batas';
import { GalatFile, type JenisGambar } from './jenis';
import { kodekan, lepas, lukis, MAKS_SISI_JPG, perkecil, periksaHasil, TIDAK_SANGGUP, TIPE, type Kanvas } from './kanvas';
import { denganOrientasi } from './kompres';
import { DPI, KERTAS, pxCetak, susunLembar, type Jatah, type Kertas } from './pasfoto';
import { bacaGambar, type Gambar } from './periksa';
import { adaUbahan, bingkai, dalamRasio, matriksPotong, ukuranHasil, UTUH, wilayah, type Bentuk, type Ukuran } from './potong';
import { susunPdf } from './pdf';
import { tembus } from './proses';

type Konteks = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;
const MAKS_SISI_WEBP = 16383;
const NAMA = { jpg: 'JPG', png: 'PNG', webp: 'WebP' };

const kanvasBaru = (w: number, h: number, p3: boolean): [Kanvas, Konteks] => {
  const k: Kanvas = typeof OffscreenCanvas === 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(1, 1);
  k.width = w;
  k.height = h;
  const c = k.getContext('2d', { willReadFrequently: true, colorSpace: p3 ? 'display-p3' : 'srgb' }) as Konteks | null;
  c?.fillRect(w - 1, h - 1, 1, 1);
  if (c?.getImageData(w - 1, h - 1, 1, 1).data[3] !== 255) { lepas(k); throw new GalatFile(TIDAK_SANGGUP); }
  c.clearRect(0, 0, w, h);
  return [k, c];
};

/** Potongan pada resolusi asli. Tanpa pelurusan, pikselnya disalin apa adanya. */
const potongKanvas = (k: Kanvas, b: Bentuk, p3: boolean): Kanvas => {
  const w = k.width, h = k.height, r = wilayah(w, h, b), [o, c] = kanvasBaru(r.w, r.h, p3);
  c.imageSmoothingEnabled = !!b.lurus;
  c.imageSmoothingQuality = 'high';
  c.setTransform(...matriksPotong(w, h, b));
  c.drawImage(k, 0, 0);
  c.setTransform(1, 0, 0, 1, 0, 0);
  return o;
};

/** Pastikan ukuran hasil masih dalam batas sebelum gambarnya dibuka. */
const pastikanMuat = (w: number, h: number, ke: JenisGambar) => {
  if (w * h > BATAS.piksel) throw new GalatFile(`Hasilnya akan menjadi ${Math.ceil(w * h / 1e6)} MP, melebihi batas 50 MP. Pilih ukuran yang lebih kecil.`);
  const maks = { jpg: MAKS_SISI_JPG, webp: MAKS_SISI_WEBP, png: Infinity }[ke];
  if (Math.max(w, h) > maks) throw new GalatFile(`Sisi hasilnya melebihi ${maks.toLocaleString('id-ID')} px, batas format ${NAMA[ke]}. Pilih ukuran yang lebih kecil.`);
};

export interface OpsiUkur { bentuk: Bentuk; ukuran: Ukuran }
const KUALITAS = 0.92;

export const ukurSatu = async (g: Gambar, o: OpsiUkur): Promise<{ blob: Blob; jenis: JenisGambar; w: number; h: number; catatan: string }> => {
  const jenis = g.jenis as JenisGambar, r = wilayah(g.w, g.h, o.bentuk), [w, h] = ukuranHasil(r.w, r.h, o.ukuran);
  if (!adaUbahan(o.bentuk) && w === g.w && h === g.h) return { blob: new Blob(denganOrientasi(g), { type: TIPE[jenis] }), jenis, w, h, catatan: 'Ukurannya sudah sama, jadi gambarnya tidak disimpan ulang.' };
  pastikanMuat(w, h, jenis);
  const coba = async (p3: boolean) => {
    let k = await lukis(g, p3);
    const ganti = (b: Kanvas) => { if (b !== k) lepas(k); k = b; };
    try {
      if (adaUbahan(o.bentuk)) ganti(potongKanvas(k, o.bentuk, p3));
      if (k.width !== w || k.height !== h) ganti(perkecil(k, w, h, p3));
      const blob = await kodekan(k, TIPE[jenis], jenis === 'png' ? undefined : KUALITAS);
      if (blob && jenis === 'webp' && blob.type !== TIPE.webp) throw new GalatFile('Browser ini belum bisa membuat WebP. Ubah dulu gambarnya menjadi JPG.');
      return { blob: blob!, profil: await periksaHasil(blob, jenis, w, h) };
    } finally {
      lepas(k);
    }
  };
  let x = await coba(g.lebar);
  const catatan = [w > r.w || h > r.h ? 'Lebih besar dari aslinya, jadi detailnya tidak bertambah.' : '', g.png?.bit === 16 ? 'Warna 16 bit menjadi 8 bit.' : ''];
  if (g.lebar && !x.profil) {
    x = await coba(false);
    catatan.push('Warna disesuaikan ke sRGB karena browser ini tidak bisa menyimpan profil warna aslinya.');
  }
  return { blob: x.blob, jenis, w, h, catatan: catatan.filter(Boolean).join(' ') };
};

/** Gambar tegak untuk layar editor, paling panjang `sisi` piksel. */
export const lihatSatu = async (g: Gambar, sisi: number): Promise<{ blob: Blob; w: number; h: number }> => {
  const s = Math.min(1, sisi / Math.max(g.w, g.h)), w = Math.max(1, Math.round(g.w * s)), h = Math.max(1, Math.round(g.h * s));
  const k = await lukis(g, false), o = s < 1 ? perkecil(k, w, h, false) : k, ke = tembus(g) ? 'png' : 'jpg';
  const blob = await kodekan(o, TIPE[ke], 0.9);
  lepas(k);
  lepas(o);
  await periksaHasil(blob, ke, w, h);
  return { blob: blob!, w: g.w, h: g.h };
};

/* ---------- pas foto ---------- */

export interface OpsiPasFoto {
  bentuk: Bentuk;
  /** satu ukuran untuk satu foto; beberapa untuk lembar */
  ukuran: Jatah[];
  kertas: Kertas | null;
}
export interface HasilPasFoto { files: { nama: string; blob: Blob; ket: string }[]; /** untuk ditampilkan */ lihat: Blob; w: number; h: number; /** foto 3 x 4 untuk formulir CV */ cv: Blob }

export const sebutCm = (n: number) => n.toLocaleString('id-ID');
const GARIS = 0.02; // cm

export const buatPasFoto = async (g: Gambar, o: OpsiPasFoto): Promise<HasilPasFoto> => {
  const S = o.kertas ? susunLembar(o.kertas, o.ukuran) : null;
  if (S?.sisa) throw new GalatFile(`${S.sisa} foto tidak muat di lembar ini. Kurangi jumlahnya.`);
  const penuh = await lukis(g, false, '#ffffff'); // foto dicetak pada warna sRGB, tanpa bagian tembus
  let dasar: Kanvas;
  try { dasar = potongKanvas(penuh, { ...o.bentuk, rasio: null }, false); } finally { lepas(penuh); }
  const F = bingkai(dasar.width, dasar.height, UTUH);
  const jpg = async (k: Kanvas, dpi = DPI): Promise<Blob> => {
    const b = await kodekan(k, TIPE.jpg, 0.95);
    await periksaHasil(b, 'jpg', k.width, k.height);
    return new Blob([setJpegDpi(new Uint8Array(await b!.arrayBuffer()), dpi) as Uint8Array<ArrayBuffer>], { type: TIPE.jpg });
  };
  const foto = (w: number, h: number): Kanvas => {
    const rasio = w / h, k = potongKanvas(dasar, { ...UTUH, potong: dalamRasio({ x: 0, y: 0, w: 1, h: 1 }, F.w, F.h, rasio) }, false);
    const b = perkecil(k, w, h, false);
    lepas(k);
    return b;
  };
  try {
    const kv = foto(480, 640), cv = await jpg(kv);
    lepas(kv);
    if (!S) {
      const { w, h } = o.ukuran[0], k = foto(pxCetak(w), pxCetak(h)), blob = await jpg(k), r = { w: k.width, h: k.height };
      lepas(k);
      return { files: [{ nama: `pas-foto-${sebutCm(w)}x${sebutCm(h)}.jpg`, blob, ket: `${sebutCm(w)} x ${sebutCm(h)} cm, ${r.w} x ${r.h} px, 300 dpi` }], lihat: blob, ...r, cv };
    }
    const nama = KERTAS[o.kertas!].nama, W = pxCetak(S.w), H = pxCetak(S.h), [k, c] = kanvasBaru(W, H, false);
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, W, H);
    const pdf = await susunPdf({ ukuran: 'a4', arah: 'tegak', margin: 'tanpa' }), hal = pdf.halamanCm(S.w, S.h);
    for (const [i, j] of o.ukuran.entries()) {
      const L = S.letak.filter((p) => p.i === i);
      if (!L.length) continue;
      const f = foto(pxCetak(j.w), pxCetak(j.h)), gbr = bacaGambar(new Uint8Array(await (await jpg(f)).arrayBuffer()));
      const pasang = hal.gambar(gbr);
      for (const p of L) {
        const x = pxCetak(p.x), y = pxCetak(p.y);
        c.drawImage(f, x, y);
        // garis potong tepat di luar foto, sehingga tidak menutupi gambarnya
        c.strokeStyle = '#8a94a3';
        c.lineWidth = 2;
        c.strokeRect(x - 1, y - 1, f.width + 2, f.height + 2);
        pasang(p.x, p.y, j.w, j.h, GARIS);
      }
      lepas(f);
    }
    const lembar = await jpg(k);
    lepas(k);
    const isi = await pdf.selesai(), n = S.letak.length, ket = `${nama}, ${n} foto`;
    return {
      files: [
        { nama: `pas-foto-${nama}.pdf`, blob: new Blob([isi], { type: 'application/pdf' }), ket: `PDF ${ket}` },
        { nama: `pas-foto-${nama}.jpg`, blob: lembar, ket: `JPG ${ket}, ${W.toLocaleString('id-ID')} x ${H.toLocaleString('id-ID')} px, 300 dpi` },
      ], lihat: lembar, w: W, h: H, cv,
    };
  } finally {
    lepas(dasar);
  }
};

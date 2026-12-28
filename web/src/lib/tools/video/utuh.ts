/* Keutuhan wadah video, dibaca dari kerangkanya saja. Pembaca video melewati bagian yang hilang di ujung file tanpa galat,
   sehingga salinan yang terputus tampak seperti video pendek. */
import { GalatFile, latin, TERPOTONG } from '../gambar/jenis';

const JENDELA = 65536;
/** Potongan kecil dari file, dibaca per jendela supaya ribuan kepala kotak tidak menjadi ribuan pembacaan. */
const pembaca = (f: Blob) => {
  let awal = 0, b = new Uint8Array(0);
  return async (p: number, n: number): Promise<Uint8Array> => {
    if (p < awal || p + n > awal + b.length) { awal = p; b = new Uint8Array(await f.slice(p, p + Math.max(n, JENDELA)).arrayBuffer()); }
    return b.subarray(p - awal, p - awal + n);
  };
};
type Baca = ReturnType<typeof pembaca>;
const lihat = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const putus = () => new GalatFile(TERPOTONG);

/** Kotak yang memang ada di tingkat atas. Buntut dengan nama lain (tambahan alat perekam) tidak dianggap bagian video. */
const KOTAK = /^(ftyp|moov|mdat|moof|mfra|sidx|ssix|styp|free|skip|wide|meta|uuid|emsg|prft|pnot|udta|pdin)$/;

/** Cari kotak bersarang, mis. ['mvex', 'mehd'], di antara p dan e. */
const cari = async (baca: Baca, p: number, e: number, [t, ...sisa]: string[]): Promise<[number, number] | null> => {
  while (p + 8 <= e) {
    const k = await baca(p, 8), n = lihat(k).getUint32(0);
    if (n < 8) return null;
    if (latin(k, 4, 8) === t) return sisa.length ? cari(baca, p + 8, p + n, sisa) : [p + 8, p + n];
    p += n;
  }
  return null;
};

/** Panjang seluruh video berfragmen menurut moov, detik; 0 bila tidak disebut. */
const detikFragmen = async (baca: Baca, p: number, e: number): Promise<number> => {
  const mehd = await cari(baca, p, e, ['mvex', 'mehd']), mvhd = await cari(baca, p, e, ['mvhd']);
  if (!mehd || !mvhd || mehd[1] - mehd[0] < 8 || mvhd[1] - mvhd[0] < 24) return 0;
  const a = await baca(mvhd[0], 24).then((b) => b.slice()), b = await baca(mehd[0], Math.min(12, mehd[1] - mehd[0]));
  const skala = lihat(a).getUint32(a[0] === 1 ? 20 : 12), lama = b[0] === 1 && b.length >= 12 ? Number(lihat(b).getBigUint64(4)) : lihat(b).getUint32(4);
  return skala ? lama / skala : 0;
};

/** Akhir fragmen terakhir menurut daftar isi sidx. */
const akhirSidx = async (baca: Baca, p: number, e: number): Promise<number> => {
  const b = await baca(p, e - p), v = lihat(b), besar = b[0] > 0, q = besar ? 28 : 20;
  if (b.length < q + 4) return 0;
  let akhir = e + (besar ? Number(v.getBigUint64(20)) : v.getUint32(16));
  for (let i = 0, n = v.getUint16(q + 2); i < n && q + 8 + i * 12 <= b.length; i++) akhir += v.getUint32(q + 4 + i * 12) & 0x7fffffff;
  return akhir;
};

const iso = async (baca: Baca, total: number): Promise<number> => {
  let p = 0, moov: [number, number] | null = null, isi = false, fragmen = false, janji = 0;
  while (p < total) {
    const k = (await baca(p, 16)).slice(), sisa = total - p;
    if (sisa < 8) { // pengisi berupa nol tidak berarti apa-apa; selain itu kepala fragmen berikutnya
      if (fragmen && k.some(Boolean)) throw putus();
      break;
    }
    const t = latin(k, 4, 8), v = lihat(k), pendek = v.getUint32(0), kenal = KOTAK.test(t);
    if (!kenal && moov && isi) break;
    if (pendek === 1 && sisa < 16) throw putus();
    const n = pendek === 1 ? Number(v.getBigUint64(8)) : pendek || sisa;
    if (n < 8) break;
    if (n > sisa) throw putus();
    if (t === 'moov') moov = [p + 8, p + n];
    if (t === 'mdat') isi = true;
    if (t === 'moof') fragmen = true;
    if (t === 'sidx') janji = Math.max(janji, await akhirSidx(baca, p + 8, p + n));
    p += n;
  }
  if (!moov || janji > total) throw putus();
  return fragmen ? detikFragmen(baca, ...moov) : 0;
};

/** Angka EBML: [nilai, panjang]. Nilai -1 berarti ukurannya tidak ditulis (siaran atau rekaman browser). */
const angka = (b: Uint8Array, p: number, id: boolean): [number, number] | null => {
  const n = Math.clz32(b[p]) - 23;
  if (n > 8 || p + n > b.length) return null;
  let v = id ? b[p] : b[p] & (0xff >> n), penuh = v === 0xff >> n;
  for (let i = 1; i < n; i++) { v = v * 256 + b[p + i]; penuh &&= b[p + i] === 0xff; }
  return [penuh && !id ? -1 : v, n];
};
const SEGMEN = 0x18538067, KLASTER = 0x1f43b675;

const webm = async (baca: Baca, total: number): Promise<void> => {
  let p = 0, klaster = false;
  while (p < total) {
    const b = await baca(p, 16), id = angka(b, 0, true);
    if (b[0] === 0) break; // pengisi
    const n = id && angka(b, id[1], false);
    if (!n) throw putus();
    klaster ||= id[0] === KLASTER;
    const isi = p + id[1] + n[1];
    if (n[0] >= 0 && isi + n[0] > total) throw putus();
    // isi segmen, dan klaster tanpa ukuran, ditelusuri satu per satu
    p = id[0] === SEGMEN || n[0] < 0 ? isi : isi + n[0];
  }
  if (!klaster) throw putus();
};

/** Melempar bila file berakhir di tengah isinya. `detik`: panjang yang dijanjikan header berfragmen, 0 bila tidak ada. */
export const pastikanLengkap = async (f: Blob): Promise<{ detik: number }> => {
  const baca = pembaca(f), k = await baca(0, 4);
  if (latin(k) !== '\x1a\x45\xdf\xa3') return { detik: await iso(baca, f.size) };
  await webm(baca, f.size);
  return { detik: 0 };
};
/** Header menjanjikan video yang jauh lebih panjang daripada isinya. */
export const kurang = (janji: number | null, ada: number) => !!janji && janji - ada > Math.max(1, janji * 0.02);

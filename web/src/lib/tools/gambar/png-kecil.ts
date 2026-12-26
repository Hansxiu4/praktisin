/* Menulis ulang PNG supaya lebih kecil, tanpa canvas sehingga warna di balik transparansi dan profilnya tidak berubah.
   Tanpa `warna`: pikselnya sama persis. Dengan `warna`: paling banyak sekian warna (palet) dengan titik-titik halus. */
import { Zlib } from 'fflate';
import { tiffOrientasi } from './exif';
import { ruangIcc } from './icc';
import type { Byte } from './jenis';
import { bacaBaris, chunkPng, SALURAN, TANDA_PNG, type Png } from './png';

/** Piksel RGBA 8 bit apa adanya, tanpa mengubah warna menurut profil. */
export const keRgba = (p: Png): Uint8Array => {
  const { w, tipe, bit, trns: t } = p, k = SALURAN[tipe], maks = (1 << Math.min(bit, 8)) - 1, o = new Uint8Array(w * p.h * 4);
  const kunci = t && tipe < 3 ? Array.from({ length: k }, (_, i) => t[i * 2] << 8 | t[i * 2 + 1]) : null;
  bacaBaris(p, (b, y) => {
    let i = y * w * 4;
    if (tipe === 6 && bit === 8) { o.set(b, i); return; }
    const penuh = (n: number) => (bit === 16 ? b[n * 2] << 8 | b[n * 2 + 1] : bit === 8 ? b[n] : b[n * bit >> 3] >> 8 - bit - (n * bit & 7) & maks);
    const v = (n: number) => (bit === 16 ? b[n * 2] : bit === 8 ? b[n] : penuh(n) * 255 / maks);
    for (let x = 0; x < w; x++, i += 4) {
      const n = x * k;
      if (tipe === 3) {
        const c = penuh(n);
        for (let j = 0; j < 3; j++) o[i + j] = p.plte![c * 3 + j] ?? 0;
        o[i + 3] = t && c < t.length ? t[c] : 255;
        continue;
      }
      const abu = tipe === 0 || tipe === 4;
      o[i] = v(n);
      o[i + 1] = abu ? o[i] : v(n + 1);
      o[i + 2] = abu ? o[i] : v(n + 2);
      o[i + 3] = tipe >= 4 ? v(n + k - 1) : kunci?.every((q, j) => q === penuh(n + j)) ? 0 : 255;
    }
  });
  return o;
};

/** Baris terfilter dengan jumlah selisih terkecil, cara yang disarankan spesifikasi PNG. */
const saring = (bpp: number, n: number) => {
  const L = Array.from({ length: 5 }, (_, f) => { const o = new Uint8Array(n + 1); o[0] = f; return o; });
  return (b: Uint8Array, u: Uint8Array): Uint8Array => {
    const S = [0, 0, 0, 0, 0], catat = (f: number, i: number, x: number) => { L[f][i + 1] = x; const s = x & 255; S[f] += s < 128 ? s : 256 - s; };
    for (let i = 0; i < n; i++) {
      const v = b[i], a = i >= bpp ? b[i - bpp] : 0, x = u[i], c = i >= bpp ? u[i - bpp] : 0;
      const pa = Math.abs(x - c), pb = Math.abs(a - c), pc = Math.abs(a + x - 2 * c);
      catat(0, i, v);
      catat(1, i, v - a);
      catat(2, i, v - x);
      catat(3, i, v - (a + x >> 1));
      catat(4, i, v - (pa <= pb && pa <= pc ? a : pb <= pc ? x : c));
    }
    return L[S.indexOf(Math.min(...S))];
  };
};

const WARNA = new Set(['gAMA', 'cHRM', 'sRGB', 'iCCP', 'cICP']);
const tulis = (p: Png, tipe: number, bit: number, baris: (y: number, o: Uint8Array) => void, palet?: Uint8Array, trns?: Uint8Array | null): Byte[] => {
  const bpx = SALURAN[tipe] * bit, n = Math.ceil(p.w * bpx / 8), idat: Byte[] = [], z = new Zlib({ level: 9 }, (d) => { idat.push(d as Byte); });
  const filter = tipe === 3 || bit < 8 ? null : saring(bpx >> 3, n);
  let kini = new Uint8Array(n), lalu = new Uint8Array(n);
  for (let y = 0; y < p.h; y++) {
    if (!filter) kini.fill(0);
    baris(y, kini);
    if (filter) z.push(filter(kini, lalu).slice(), y === p.h - 1);
    else { const o = new Uint8Array(n + 1); o.set(kini, 1); z.push(o, y === p.h - 1); }
    [kini, lalu] = [lalu, kini];
  }
  const kepala = new Uint8Array(13), v = new DataView(kepala.buffer);
  v.setUint32(0, p.w);
  v.setUint32(4, p.h);
  kepala.set([bit, tipe], 8);
  return [
    TANDA_PNG, chunkPng('IHDR', kepala), ...p.chunk.filter((c) => WARNA.has(c.tipe)).map((c) => c.utuh),
    ...(palet ? [chunkPng('PLTE', palet)] : []), ...(trns?.length ? [chunkPng('tRNS', trns)] : []), ...(p.orient > 1 ? [chunkPng('eXIf', tiffOrientasi(p.orient))] : []),
    ...idat.filter((d) => d.length).map((d) => chunkPng('IDAT', d)), chunkPng('IEND', new Uint8Array(0)),
  ];
};

/** Tulis gambar berpalet. `indeks(i)`: nomor warna titik ke-i. Warna tembus ditaruh di depan supaya tRNS pendek. */
const tulisPalet = (p: Png, warna: number[][], indeks: (i: number) => number): Byte[] => {
  const urut = warna.map((_, i) => i).sort((a, b) => warna[a][3] - warna[b][3]), ke = new Uint8Array(warna.length);
  urut.forEach((lama, baru) => { ke[lama] = baru; });
  const bit = warna.length <= 2 ? 1 : warna.length <= 4 ? 2 : warna.length <= 16 ? 4 : 8;
  return tulis(p, 3, bit, (y, o) => { for (let x = 0; x < p.w; x++) o[x * bit >> 3] |= ke[indeks(y * p.w + x)] << 8 - bit - (x * bit & 7); },
    Uint8Array.from(urut.flatMap((i) => warna[i].slice(0, 3))), Uint8Array.from(urut.map((i) => warna[i][3]).filter((a) => a < 255)));
};

/** Kelompok warna yang mirip: 5 bit per kanal dan 4 bit alfa. */
const kunci = (r: number, g: number, b: number, a: number) => r >> 3 << 14 | g >> 3 << 9 | b >> 3 << 4 | a >> 4;
interface Titik { c: number[]; n: number }

/** Palet terbaik: potong ruang warna di sisi yang paling beragam, lalu rapikan dengan rata-rata berulang. */
const pilihPalet = (d: Uint8Array, maks: number): number[][] => {
  const N = new Float64Array(1 << 19), S = new Float64Array(1 << 21);
  let tembus = false;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (!a) { tembus = true; continue; }
    const k = kunci(d[i], d[i + 1], d[i + 2], a);
    N[k]++;
    for (let j = 0; j < 4; j++) S[k * 4 + j] += d[i + j];
  }
  const T: Titik[] = [];
  for (let k = 0; k < N.length; k++) if (N[k]) T.push({ n: N[k], c: [0, 1, 2, 3].map((j) => S[k * 4 + j] / N[k]) });
  const ukur = (L: Titik[]) => {
    const n = L.reduce((s, t) => s + t.n, 0), rata = [0, 1, 2, 3].map((j) => L.reduce((s, t) => s + t.c[j] * t.n, 0) / n);
    const ragam = [0, 1, 2, 3].map((j) => L.reduce((s, t) => s + (t.c[j] - rata[j]) ** 2 * t.n, 0)), sisi = ragam.indexOf(Math.max(...ragam));
    return { L, rata, sisi, ragam: L.length > 1 ? ragam[sisi] : 0 };
  };
  const kotak = T.length ? [ukur(T)] : [], muat = maks - (tembus ? 1 : 0);
  while (kotak.length < muat) {
    const i = kotak.reduce((m, k, j) => (k.ragam > kotak[m].ragam ? j : m), 0), k = kotak[i];
    if (!k?.ragam) break;
    const kiri = k.L.filter((t) => t.c[k.sisi] <= k.rata[k.sisi]), kanan = k.L.filter((t) => t.c[k.sisi] > k.rata[k.sisi]);
    if (!kiri.length || !kanan.length) { k.ragam = 0; continue; }
    kotak.splice(i, 1, ukur(kiri), ukur(kanan));
  }
  let P = kotak.map((k) => k.rata);
  for (let kali = 0; kali < 4; kali++) {
    const G = P.map(() => ({ n: 0, c: [0, 0, 0, 0], berat: 0, inti: [] as number[] }));
    for (const t of T) {
      const g = G[dekat(P, t.c[0], t.c[1], t.c[2], t.c[3])];
      g.n += t.n;
      for (let j = 0; j < 4; j++) g.c[j] += t.c[j] * t.n;
      if (t.n > g.berat) { g.berat = t.n; g.inti = t.c; }
    }
    // satu warna yang menguasai kelompoknya (latar putih, garis hitam) dipakai apa adanya
    P = P.map((c, i) => (G[i].n ? (G[i].berat > G[i].n / 2 ? G[i].inti : G[i].c.map((x) => x / G[i].n)) : c));
  }
  return [...(tembus ? [[0, 0, 0, 0]] : []), ...P.map((c) => c.map(Math.round))];
};
function dekat(P: number[][], r: number, g: number, b: number, a: number): number {
  let m = 0, jarak = Infinity;
  for (let i = 0; i < P.length; i++) {
    const c = P[i], x = (c[0] - r) ** 2 * 2 + (c[1] - g) ** 2 * 4 + (c[2] - b) ** 2 * 3 + (c[3] - a) ** 2 * 4;
    if (x < jarak) { jarak = x; m = i; }
  }
  return m;
}

/** Nomor palet tiap titik. Sisa pembulatan disebar ke tetangganya (Floyd-Steinberg) agar gradasi tidak bergaris. */
const petakan = (d: Uint8Array, w: number, h: number, P: number[][]): Uint8Array => {
  const o = new Uint8Array(w * h), ingat = new Int16Array(1 << 22).fill(-1), KUAT = 0.8;
  const pekat = P.map((c, i) => [c, i] as const).filter(([c]) => c[3] === 255).map(([, i]) => i), paletPekat = pekat.map((i) => P[i]);
  let kini = new Float32Array((w + 2) * 3), nanti = new Float32Array((w + 2) * 3);
  const jepit = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i++) {
      const s = i * 4, a = d[s + 3], e = (x + 1) * 3;
      if (!a) continue; // palet nomor 0 adalah tembus
      const r = jepit(d[s] + kini[e]), g = jepit(d[s + 1] + kini[e + 1]), b = jepit(d[s + 2] + kini[e + 2]);
      // titik pekat hanya boleh memakai warna pekat; alfa 254 dan 255 dibedakan lewat bit terakhir
      const k = (r >> 2) << 16 | (g >> 2) << 10 | (b >> 2) << 4 | (a === 255 && pekat.length ? 15 : Math.min(14, a >> 4));
      let m = ingat[k];
      if (m < 0) {
        const q = [(r & 252) + 1.5, (g & 252) + 1.5, (b & 252) + 1.5];
        m = ingat[k] = a === 255 && pekat.length ? pekat[dekat(paletPekat, q[0], q[1], q[2], 255)] : dekat(P, q[0], q[1], q[2], a);
      }
      o[i] = m;
      for (let j = 0; j < 3; j++) {
        const sisa = (j === 0 ? r : j === 1 ? g : b) - P[m][j];
        if (!sisa) continue;
        const v = sisa * KUAT / 16;
        kini[e + 3 + j] += v * 7;
        nanti[e - 3 + j] += v * 3;
        nanti[e + j] += v * 5;
        nanti[e + 3 + j] += v;
      }
    }
    [kini, nanti] = [nanti, kini];
    nanti.fill(0);
  }
  return o;
};

/** `susut`: warnanya dikurangi, jadi pikselnya tidak lagi sama persis. */
export const kecilkanPng = (p: Png, warna?: number): { bagian: Byte[]; susut: boolean } => {
  const abuIcc = !!p.icc && ruangIcc(p.icc) !== 'RGB'; // profil abu-abu hanya sah untuk PNG abu-abu
  if (abuIcc || (p.bit === 16 && !warna)) {
    const salin = (): { bagian: Byte[]; susut: boolean } => {
      const n = Math.ceil(p.w * SALURAN[p.tipe] * p.bit / 8), penuh = new Uint8Array(n * p.h);
      bacaBaris(p, (b, y) => { penuh.set(b, y * n); });
      return { bagian: tulis(p, p.tipe, p.bit, (y, o) => o.set(penuh.subarray(y * n, y * n + n)), p.plte ?? undefined, p.trns), susut: false };
    };
    return salin();
  }
  const d = keRgba(p), u = new Uint32Array(d.buffer), maks = Math.min(256, warna ?? 256), ada = new Map<number, number>();
  for (let i = 0, lalu = -1; i < u.length && ada.size <= maks; i++) if (u[i] !== lalu) { lalu = u[i]; if (!ada.has(lalu)) ada.set(lalu, ada.size); }
  if (ada.size <= maks) return { bagian: tulisPalet(p, [...ada.keys()].map((c) => [c & 255, c >>> 8 & 255, c >>> 16 & 255, c >>> 24]), (i) => ada.get(u[i])!), susut: false };
  if (warna) {
    const P = pilihPalet(d, warna), o = petakan(d, p.w, p.h, P);
    return { bagian: tulisPalet(p, P, (i) => o[i]), susut: true };
  }
  let alfa = false, abu = !p.icc;
  for (let i = 0; i < d.length && (!alfa || abu); i += 4) { if (d[i + 3] !== 255) alfa = true; if (d[i] !== d[i + 1] || d[i] !== d[i + 2]) abu = false; }
  const saluran = abu ? (alfa ? [0, 3] : [0]) : alfa ? [0, 1, 2, 3] : [0, 1, 2], k = saluran.length;
  return { bagian: tulis(p, [0, 0, 4, 2, 6][k], 8, (y, o) => { for (let x = 0, s = y * p.w * 4; x < p.w; x++, s += 4) for (let j = 0; j < k; j++) o[x * k + j] = d[s + saluran[j]]; }), susut: false };
};

/* Pembuat DNG contoh untuk uji: sensor Bayer RGGB 16 bit tanpa kompresi dengan "kamera" yang warnanya sama dengan sRGB.
   Semua piksel dihitung di sini, tanpa foto sungguhan. */
type Titik = (x: number, y: number) => number[];

export interface OpsiDng {
  /** ukuran foto sesudah dipotong (DefaultCropSize), sebelum orientasi */
  w: number; h: number;
  /** warna sRGB 0 sampai 255 */
  warna: Titik;
  orient?: number;
  /** pinggiran sensor yang tidak termasuk foto */
  tepi?: number;
  /** pratinjau JPG di dalam DNG */
  pratinjau?: { jpg: Buffer; w: number; h: number };
  /** tag kompresi; 52546 berarti JPEG XL, tetapi datanya tetap mentah sehingga pasti gagal dibuka */
  kompresi?: number;
}

const huruf = (s: string) => Buffer.from(s + '\0', 'latin1');
const u16 = (...L: number[]) => { const b = Buffer.alloc(L.length * 2); L.forEach((v, i) => b.writeUInt16LE(v, i * 2)); return b; };
const u32 = (...L: number[]) => { const b = Buffer.alloc(L.length * 4); L.forEach((v, i) => b.writeUInt32LE(v, i * 4)); return b; };
const pecahan = (...L: number[]) => { const b = Buffer.alloc(L.length * 8); L.forEach((v, i) => { b.writeInt32LE(Math.round(v * 10000), i * 8); b.writeInt32LE(10000, i * 8 + 4); }); return b; };
const linear = Array.from({ length: 256 }, (_, v) => Math.round(1024 + 60000 * (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)));

/** [tag, jenis TIFF, jumlah, isi] */
type Tag = [number, number, number, Buffer];
const direktori = (L: Tag[], mulai: number): Buffer => {
  L.sort((a, b) => a[0] - b[0]);
  const kepala = 2 + L.length * 12 + 4, isi: Buffer[] = [], daftar: Buffer[] = [];
  let p = mulai + kepala;
  for (const [tag, jenis, n, d] of L) {
    const genap = Buffer.concat([d, Buffer.alloc(Math.max(0, 4 - d.length) + (d.length > 4 ? d.length & 1 : 0))]);
    daftar.push(u16(tag, jenis), u32(n), d.length <= 4 ? genap : u32(p));
    if (d.length > 4) { isi.push(genap); p += genap.length; }
  }
  return Buffer.concat([u16(L.length), ...daftar, u32(0), ...isi]);
};

export const dng = (o: OpsiDng): Buffer => {
  const t = o.tepi ?? 8, W = o.w + 2 * t, H = o.h + 2 * t, sensor = new Uint16Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = o.warna(Math.min(o.w - 1, Math.max(0, x - t)), Math.min(o.h - 1, Math.max(0, y - t)));
    sensor[y * W + x] = linear[c[(y & 1) + (x & 1)]]; // RGGB
  }
  const p = o.pratinjau, data = Buffer.from(sensor.buffer), alat = huruf('ALAT-RAHASIA'), model = huruf('MODEL-RAHASIA');
  /* Direktori di depan dan piksel di belakang, seperti file dari HP: file yang terpotong tetap terbaca headernya.
     Panjang direktori tidak bergantung pada isinya, jadi letak data dihitung dari susunan pertama. */
  const susun = (diSub: number, diJpg: number, diSensor: number) => {
    const L: Tag[] = [
      [254, 4, 1, u32(0)], [256, 4, 1, u32(W)], [257, 4, 1, u32(H)], [258, 3, 1, u16(16)], [259, 3, 1, u16(o.kompresi ?? 1)], [262, 3, 1, u16(32803)],
      [271, 2, alat.length, alat], [272, 2, model.length, model], [273, 4, 1, u32(diSensor)], [274, 3, 1, u16(o.orient ?? 1)], [277, 3, 1, u16(1)],
      [278, 4, 1, u32(H)], [279, 4, 1, u32(data.length)], [33421, 3, 2, u16(2, 2)], [33422, 1, 4, Buffer.from([0, 1, 1, 2])],
      [50706, 1, 4, Buffer.from([1, 4, 0, 0])], [50708, 2, model.length, model], [50714, 3, 1, u16(1024)], [50717, 4, 1, u32(61024)],
      [50719, 4, 2, u32(t, t)], [50720, 4, 2, u32(o.w, o.h)],
      [50721, 10, 9, pecahan(3.2406, -1.5372, -0.4986, -0.9689, 1.8758, 0.0415, 0.0557, -0.204, 1.057)], [50728, 5, 3, pecahan(1, 1, 1)], [50778, 3, 1, u16(21)],
    ];
    if (p) L.push([330, 4, 1, u32(diSub)]);
    const sub = p ? direktori([
      [254, 4, 1, u32(1)], [256, 4, 1, u32(p.w)], [257, 4, 1, u32(p.h)], [258, 3, 3, u16(8, 8, 8)], [259, 3, 1, u16(7)], [262, 3, 1, u16(6)],
      [273, 4, 1, u32(diJpg)], [277, 3, 1, u16(3)], [278, 4, 1, u32(p.h)], [279, 4, 1, u32(p.jpg.length)],
    ], diSub) : Buffer.alloc(0);
    return [direktori(L, 8), sub];
  };
  const jpg = p ? Buffer.concat([p.jpg, Buffer.alloc(p.jpg.length & 1)]) : Buffer.alloc(0);
  const [a, b] = susun(0, 0, 0), diSub = 8 + a.length, diJpg = diSub + b.length, diSensor = diJpg + jpg.length;
  return Buffer.concat([Buffer.from('II*\0', 'latin1'), u32(8), ...susun(diSub, diJpg, diSensor), jpg, data]);
};

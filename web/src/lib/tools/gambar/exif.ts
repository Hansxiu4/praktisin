/* Orientasi EXIF: membaca nilainya dan menerapkannya sebagai matriks. */

/** Letak nilai orientasi (2 byte) di dalam blok TIFF; 0 bila tidak ada atau tidak terbaca. */
export const letakOrientasi = (b: Uint8Array): number => {
  const le = b[0] === 0x49 && b[1] === 0x49;
  if (b.length < 14 || (!le && !(b[0] === 0x4d && b[1] === 0x4d))) return 0;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), ifd = v.getUint32(4, le);
  if (ifd + 2 > b.length) return 0;
  for (let i = 0, n = v.getUint16(ifd, le); i < n && ifd + 14 + i * 12 <= b.length; i++) if (v.getUint16(ifd + 2 + i * 12, le) === 0x0112) return ifd + 10 + i * 12;
  return 0;
};

/** Blok TIFF yang hanya berisi orientasi. */
export const tiffOrientasi = (o: number) => Uint8Array.of(0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, o, 0, 0, 0, 0, 0, 0);

/** Orientasi 1 sampai 8 dari blok TIFF; 1 bila tidak ada atau tidak terbaca. */
export const orientasi = (b: Uint8Array): number => {
  const p = letakOrientasi(b), o = p ? (b[0] === 0x49 ? b[p] | b[p + 1] << 8 : b[p] << 8 | b[p + 1]) : 1;
  return o >= 1 && o <= 8 ? o : 1;
};

/** Dari titik gambar tersimpan (x, y dalam 0 sampai 1, y ke bawah) ke titik tampil:
    x' = a x + c y + e, y' = b x + d y + f. Urutannya sama dengan setTransform. */
export const MATRIKS: Record<number, readonly [number, number, number, number, number, number]> = {
  1: [1, 0, 0, 1, 0, 0], 2: [-1, 0, 0, 1, 1, 0], 3: [-1, 0, 0, -1, 1, 1], 4: [1, 0, 0, -1, 0, 1],
  5: [0, 1, 1, 0, 0, 0], 6: [0, 1, -1, 0, 1, 0], 7: [0, -1, -1, 0, 1, 1], 8: [0, -1, 1, 0, 0, 1],
};

export const ukuranTegak = (w: number, h: number, o: number): [number, number] => (o < 5 ? [w, h] : [h, w]);

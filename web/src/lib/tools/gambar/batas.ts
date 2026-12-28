/* Batas file gambar dan Gabung PDF. Nilainya sama dengan `accept` di lib/tools/registry.ts (dijaga tests/unit/gambar.test.ts
   dan tests/unit/gabung.test.ts). */
const MB = 1024 ** 2;
export const BATAS = { file: 20, perFile: 25 * MB, total: 100 * MB, piksel: 50e6 };
/** Hasil HEIC ke JPG 48 MP bisa mencapai 40 MB, dan harus bisa langsung dikompres. */
export const BATAS_KOMPRES = { ...BATAS, perFile: 50 * MB };
/** Gambar di Gabung PDF tetap mengikuti BATAS per file dan piksel. */
export const BATAS_GABUNG = { file: 20, perFile: 50 * MB, total: 100 * MB, halaman: 500 };
/** Tool yang mengolah satu PDF: Atur PDF dan PDF ke Gambar. */
export const BATAS_SATU_PDF = { file: 1, perFile: 100 * MB, total: 100 * MB, halaman: 2000 };
/** Buat ZIP, dan membuka satu ZIP. */
export const BATAS_ZIP = { file: 100, perFile: 200 * MB, total: 500 * MB };
export const BATAS_BUKA_ZIP = { file: 1, perFile: 500 * MB, total: 500 * MB };
/** Daftar nama untuk Sertifikat Massal. */
export const BATAS_TABEL = { file: 1, perFile: 5 * MB, total: 5 * MB };
/** Foto RAW jauh lebih besar; diproses satu per satu. Piksel tetap mengikuti BATAS. */
export const BATAS_DNG = { file: 10, perFile: 100 * MB, total: 1000 * MB };
export type Batas = Pick<typeof BATAS, 'file' | 'perFile' | 'total'>;

type F = { name: string; size: number };
export const masalahFile = (ukuran: number, batas: Batas = BATAS): string => (ukuran > batas.perFile ? `Ukuran file melebihi ${batas.perFile / MB} MB. Pakai file yang lebih kecil.` : '');

const sebut = (L: F[]) => L.slice(0, 3).map((f) => f.name).join(', ') + (L.length > 3 ? `, dan ${L.length - 3} lainnya` : '');

/** Pilih file baru yang masih muat. File yang terlalu besar tetap masuk daftar agar alasannya tampil di barisnya,
    tetapi tidak dihitung ke total karena tidak pernah diproses. */
export const terima = <T extends F>(ada: F[], baru: T[], batas: Batas = BATAS): { masuk: T[]; pesan: string } => {
  const masuk: T[] = [], lebih: T[] = [], berat: T[] = [];
  const hitung = (f: F) => (masalahFile(f.size, batas) ? 0 : f.size);
  let total = ada.reduce((s, f) => s + hitung(f), 0);
  for (const f of baru) {
    if (ada.length + masuk.length >= batas.file) lebih.push(f);
    else if (total + hitung(f) > batas.total) berat.push(f);
    else { masuk.push(f); total += hitung(f); }
  }
  return {
    masuk,
    pesan: [lebih.length && `Maksimal ${batas.file} file. Tidak ditambahkan: ${sebut(lebih)}.`, berat.length && `Total maksimal ${batas.total / MB} MB. Tidak ditambahkan: ${sebut(berat)}.`].filter(Boolean).join(' '),
  };
};

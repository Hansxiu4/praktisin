/* Batas file gambar. Nilainya sama dengan `accept` di lib/tools/registry.ts (dijaga tests/unit/gambar.test.ts). */
const MB = 1024 ** 2;
export const BATAS = { file: 20, perFile: 25 * MB, total: 100 * MB, piksel: 50e6 };

type F = { name: string; size: number };
export const masalahFile = (ukuran: number): string => (ukuran > BATAS.perFile ? 'Ukuran file melebihi 25 MB. Pakai file yang lebih kecil.' : '');

const sebut = (L: F[]) => L.slice(0, 3).map((f) => f.name).join(', ') + (L.length > 3 ? `, dan ${L.length - 3} lainnya` : '');

/** Pilih file baru yang masih muat. File yang terlalu besar tetap masuk daftar agar alasannya tampil di barisnya,
    tetapi tidak dihitung ke total karena tidak pernah diproses. */
export const terima = <T extends F>(ada: F[], baru: T[]): { masuk: T[]; pesan: string } => {
  const masuk: T[] = [], lebih: T[] = [], berat: T[] = [];
  const hitung = (f: F) => (masalahFile(f.size) ? 0 : f.size);
  let total = ada.reduce((s, f) => s + hitung(f), 0);
  for (const f of baru) {
    if (ada.length + masuk.length >= BATAS.file) lebih.push(f);
    else if (total + hitung(f) > BATAS.total) berat.push(f);
    else { masuk.push(f); total += hitung(f); }
  }
  return {
    masuk,
    pesan: [lebih.length && `Maksimal ${BATAS.file} file. Tidak ditambahkan: ${sebut(lebih)}.`, berat.length && `Total maksimal 100 MB. Tidak ditambahkan: ${sebut(berat)}.`].filter(Boolean).join(' '),
  };
};

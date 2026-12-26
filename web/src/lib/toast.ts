/* Aturan daftar toast, terpisah dari tampilannya (components/Toaster.tsx). */
export type ToastKind = 'ok' | 'err' | 'info';
export interface Toast {
  id: number; msg: string; kind: ToastKind; act?: [string, () => void];
  /** halaman asal; pesan dengan tombol ditutup saat halaman ini ditinggalkan */
  di?: string;
}

const MAKS = 3;
const sama = (a: Toast, b: Toast) => !a.act && !b.act && a.msg === b.msg && a.kind === b.kind;

/** Pesan yang sama menggantikan yang sudah tampil di tempatnya. Bila penuh, yang tergusur adalah pesan tertua tanpa
    tombol: tombol seperti Urungkan hanya hilang karena ditekan, waktunya habis, atau halamannya ditinggalkan (diHalaman). */
export const tambahToast = (list: Toast[], t: Toast): Toast[] => {
  if (list.some((x) => sama(x, t))) return list.map((x) => (sama(x, t) ? t : x));
  const L = [...list, t];
  const lebih = L.length > MAKS ? L.find((x) => !x.act && x !== t) : undefined;
  return L.filter((x) => x !== lebih);
};

const polos = (p?: string) => p?.replace(/\/+$/, '');
/** Pesan yang tetap tampil di halaman ini: Urungkan milik halaman lain ditutup, karena akibatnya tidak lagi terlihat. */
export const diHalaman = (list: Toast[], jalur: string): Toast[] => {
  const L = list.filter((t) => !t.act || t.di === undefined || polos(t.di) === polos(jalur));
  return L.length === list.length ? list : L;
};

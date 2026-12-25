/* Aturan daftar toast, terpisah dari tampilannya (components/Toaster.tsx). */
export type ToastKind = 'ok' | 'err' | 'info';
export interface Toast { id: number; msg: string; kind: ToastKind; act?: [string, () => void] }

const MAKS = 3;
const sama = (a: Toast, b: Toast) => !a.act && !b.act && a.msg === b.msg && a.kind === b.kind;

/** Pesan yang sama menggantikan yang sudah tampil di tempatnya. Bila penuh, yang tergusur adalah pesan tertua tanpa
    tombol: tombol seperti Urungkan hanya hilang karena ditekan atau waktunya habis. */
export const tambahToast = (list: Toast[], t: Toast): Toast[] => {
  if (list.some((x) => sama(x, t))) return list.map((x) => (sama(x, t) ? t : x));
  const L = [...list, t];
  const lebih = L.length > MAKS ? L.find((x) => !x.act && x !== t) : undefined;
  return L.filter((x) => x !== lebih);
};

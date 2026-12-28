/* Dari tabel dan sertifikat di editor menjadi daftar penerima yang sudah diperiksa. Memuat registry dokumen dan mesin, jadi hanya
   boleh dipakai lewat import(). Huruf yang tidak ada di font dilaporkan: mesin menghapusnya tanpa memberi tahu. */
import { nextNumber } from '@/lib/actions';
import { getDoc } from '@/lib/documents/registry';
import { sampleFields } from '@/lib/documents/sample';
import { layout } from '@/lib/documents/state';
import type { DocState } from '@/lib/documents/types';
import { validate } from '@/lib/documents/validate';
import { widths } from '@/lib/engine/fonts';
import { renderSvg } from '@/lib/engine/svg';
import { EDITOR, MAKS_BARIS, URUT, type Peta, type Tabel } from './tabel';

export { getState, whenReady } from '@/lib/store';

const ID = 'sertifikat', D = getDoc(ID)!;
const F = Object.fromEntries(D.form.flatMap((s) => s.f).map((f) => [f.k, f]));
export interface Orang { name: string; no: string; as: string; desc: string }
export interface Baris { baris: number; nama: string; pesan: string[] }
export interface Susunan {
  orang: Orang[];
  /** tidak bisa dibuat sebelum diperbaiki atau dilewati */
  buruk: Baris[];
  /** mungkin disengaja: nama kembar dan isian kosong */
  tanya: Baris[];
  /** masalah pada isian yang sama untuk semua sertifikat */
  umum: string[];
  /** kolom editor yang masih data contoh */
  contoh: string[];
  /** lima baris pertama seperti yang akan dicetak */
  awal: (Orang & { baris: number })[];
}

/** Rapikan tanpa membuang huruf: bentuk Unicode disatukan, penanda yang memang tidak terlihat dilepas. */
export const rapikan = (s: string, baris = false): string => {
  const t = s.normalize('NFC').replace(/[\u00ad\u200b\u200e\u200f\u2060\ufeff]/g, '');
  return (baris ? t.replace(/[^\S\n]+/g, ' ') : t.replace(/\s+/g, ' ')).trim();
};
/** Huruf yang tidak ada di salah satu font, tanpa pengulangan. */
export const hurufAsing = (s: string, fonts: string[]): string[] =>
  [...new Set([...s].filter((c) => !/\s/.test(c) && fonts.some((f) => widths(f, 400)[c] == null || widths(f, 700)[c] == null)))];

const gabung = (S: DocState, o: Orang): DocState => ({ ...S, data: { ...S.data, ...o } });
export const susunSatu = (S: DocState, o: Orang) => {
  const d = layout(ID, gabung(S, o));
  if (d.pages.length !== 1) throw new Error('Sertifikat harus satu halaman');
  return d;
};
export const lihat = (S: DocState, o: Orang): string => renderSvg(susunSatu(S, o));
export const ringkas = (S: DocState) => ({ template: D.tpls.find((t) => t.id === S.tpl)?.name ?? D.tpls[0].name, judul: String(S.data.title || 'Sertifikat'), biz: String(S.data.biz || ''), nomor: String(S.data.no || '') });

export const susun = (t: Tabel, judul: boolean, p: Peta, S0: DocState): Susunan => {
  const tpl = D.tpls.find((q) => q.id === S0.tpl) ?? D.tpls[0], font = S0.font || tpl.font, hias = 'playfair';
  const FONT: Record<string, string[]> = { name: [hias], title: [tpl.st === 'modern' ? font : hias] };
  const S = S0.data, mulai = judul ? 1 : 0, nomorAwal = rapikan(String(S.no || '')), bisaUrut = nextNumber(nomorAwal) !== nomorAwal;
  const cek = (k: string, v: string): string[] => {
    const n = [...v].length, a = hurufAsing(v, FONT[k] ?? [font]), l = k === 'name' ? 'Nama' : F[k].l;
    return [n > F[k].max! && `${l} terlalu panjang: ${n} huruf, maksimal ${F[k].max}.`, a.length && `${l} memakai huruf yang tidak ada di font sertifikat: ${a.slice(0, 8).join(' ')}${a.length > 8 ? ' ...' : ''}`].filter((x) => !!x) as string[];
  };
  const semua = t.sel.slice(mulai).map((b, i) => {
    const ambil = (k: number, multi = false) => rapikan(b[k] ?? '', multi);
    const o: Orang = {
      name: ambil(p.nama), no: p.nomor >= 0 ? ambil(p.nomor) : '',
      as: p.sebagai === EDITOR ? String(S.as ?? '') : ambil(p.sebagai), desc: p.ket === EDITOR ? String(S.desc ?? '') : ambil(p.ket, true),
    };
    const pesan = [
      ...(o.name ? cek('name', o.name) : ['Nama kosong.']),
      ...(p.nomor >= 0 ? cek('no', o.no) : []), ...(p.sebagai >= 0 ? cek('as', o.as) : []), ...(p.ket >= 0 ? cek('desc', o.desc) : []),
      ...(t.lebih.includes(i + mulai) ? ['Kolomnya lebih banyak daripada baris pertama. Di CSV, nama yang memakai koma harus diapit tanda kutip.'] : []),
    ];
    return { o, pesan, baris: t.no[i + mulai] };
  });
  const buruk = semua.filter((x) => x.pesan.length), baik = semua.filter((x) => !x.pesan.length);
  let no = nomorAwal;
  for (const [i, x] of baik.entries()) if (p.nomor === URUT) { if (i && bisaUrut) no = nextNumber(no); x.o.no = bisaUrut ? no : ''; }

  const kembar = (k: 'name' | 'no', l: string) => {
    const M = new Map<string, number[]>();
    for (const x of baik) if (x.o[k]) { const q = x.o[k].toLowerCase(); M.set(q, [...(M.get(q) ?? []), x.baris]); }
    return (x: (typeof baik)[number]) => { const L = (M.get(x.o[k].toLowerCase()) ?? []).filter((b) => b !== x.baris); return L.length ? `${l} sama dengan baris ${L.slice(0, 5).join(', ')}${L.length > 5 ? ', ...' : ''}.` : ''; };
  };
  const namaSama = kembar('name', 'Nama'), nomorSama = kembar('no', 'Nomor');
  const tanya = baik.map((x) => ({
    baris: x.baris, nama: x.o.name,
    pesan: [namaSama(x), p.nomor >= 0 && nomorSama(x), p.nomor >= 0 && !x.o.no && 'Nomor kosong.', p.sebagai >= 0 && !x.o.as && '“Sebagai” kosong.', p.ket >= 0 && !x.o.desc && 'Keterangan kosong.'].filter((s) => !!s) as string[],
  })).filter((x) => x.pesan.length);

  const orang = baik.map((x) => x.o), dipakai = new Set(['name', p.nomor !== URUT && 'no', p.sebagai >= 0 && 'as', p.ket >= 0 && 'desc']);
  const E = validate(D, { ...S, name: 'Nama' });
  const umum = [
    semua.length > MAKS_BARIS && `Ada ${semua.length} baris, sedangkan batasnya ${MAKS_BARIS}.`,
    ...Object.values(E),
    ...Object.values(F).filter((f) => (f.t === 'text' || f.t === 'area') && !dipakai.has(f.k)).flatMap((f) => cek(f.k, String(S[f.k] ?? ''))),
    p.nomor === URUT && orang.length && [...orang.at(-1)!.no].length > F.no.max! && 'Nomor sertifikat menjadi terlalu panjang.',
  ].filter((x) => !!x) as string[];
  return {
    orang, umum, tanya, buruk: buruk.map((x) => ({ baris: x.baris, nama: x.o.name, pesan: x.pesan })),
    contoh: sampleFields(D, S0).filter((x) => !dipakai.has(x.k)).map((x) => x.l),
    awal: semua.slice(0, 5).map((x) => ({ ...x.o, baris: x.baris })),
  };
};
export const bisaUrut = (S: DocState): boolean => { const n = rapikan(String(S.data.no || '')); return nextNumber(n) !== n; };

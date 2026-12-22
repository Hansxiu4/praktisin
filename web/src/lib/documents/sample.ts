/* Deteksi kolom yang masih berisi data contoh, dengan membandingkan nilai terhadap D.sample.
   TypeScript murni, tanpa React. Flag DocState.sample hanya menentukan cara memeriksa, bukan hasilnya:
   - sample true: setiap kolom tak kosong yang sama persis dengan contoh dokumen ini dihitung contoh,
     kecuali kolom NETRAL (nilai umum yang wajar dipakai apa adanya). Kolom baru otomatis ikut diperiksa.
   - sample false (mulai kosong, hasil salin, draf lama, impor): hanya kolom FIKTIF yang diperiksa,
     terhadap contoh SEMUA jenis dokumen, karena draf lama bisa tercemar contoh dokumen lain. */
import type { DocData } from '@/lib/engine/doc';
import { DOCS } from './registry';
import type { DocDef, DocState, Field } from './types';

/** Kolom yang tidak pernah dihitung contoh (pengaturan atau kalimat umum). */
export const NETRAL = ['cur', 'discType', 'disc', 'taxOn', 'taxName', 'tax', 'fee', 'feeName', 'title', 'method', 'payNote', 'notes', 'terms', 'valid', 'attach', 'close'];

/** Kolom yang nilainya pasti fiktif bila sama dengan contoh mana pun (diperiksa juga saat sample false). */
export const FIKTIF = ['logo', 'biz', 'bizAddr', 'bizPhone', 'bizEmail', 'custAddr', 'custPhone', 'custEmail', 'bank', 'rek', 'phone', 'email', 'addr'];

/** Kolom rekening: bila masih contoh, dokumen memuat rekening yang bukan milik pengguna. */
export const BANK = ['bank', 'rek', 'an'];

export interface SampleField {
  /** kunci kolom di data */
  k: string;
  /** label kolom di formulir, ditambah nama bagian bila label yang sama ada di bagian lain */
  l: string;
  /** id bagian formulir yang memuat kolom ini */
  sec: string;
  /** jalur kolom pertama yang perlu difokuskan, mis. items.1.name */
  path: string;
}

type St = Pick<DocState, 'data' | 'sample'>;

const json = (v: unknown) => JSON.stringify(v ?? null);
const TEXT = new Set<Field['t']>(['text', 'area', 'tel', 'email', 'date', 'select']);

const empty = (v: unknown): boolean =>
  v == null || v === '' || (Array.isArray(v) && v.every((r) => !r || typeof r !== 'object' || Object.values(r as object).every((x) => x == null || x === '' || typeof x === 'number')));

/** Logo contoh: objek bertanda sample tanpa gambar unggahan. */
const sampleLogo = (v: unknown) => !!v && typeof v === 'object' && 'sample' in (v as object) && !(v as { src?: unknown }).src;

const fields = (D: DocDef) => D.form.flatMap((s) => s.f.filter((f) => f.t !== 'sum').map((f) => ({ f, sec: s.id })));

/** Label kolom untuk dialog: bila label yang sama ada di lebih dari satu bagian formulir, tambahkan nama bagiannya,
    mis. "Alamat (Informasi pelanggan)". */
const labelOf = (D: DocDef, f: Field, sec: string): string => {
  const secs = new Set(D.form.filter((s) => s.f.some((x) => x.t !== 'sum' && x.l === f.l)).map((s) => s.id));
  return secs.size > 1 ? `${f.l} (${D.form.find((s) => s.id === sec)!.t})` : f.l;
};
const fieldOf = (D: DocDef, k: string) => fields(D).find((x) => x.f.k === k)?.f;

/** Satu baris daftar dihitung contoh bila semua kolom teksnya sama dengan salah satu baris contoh
    (jumlah atau harga yang diubah tidak membuat baris itu menjadi data asli). */
const sampleRow = (row: DocData, ref: DocData[], sub?: Field[]): boolean => {
  if (!row || typeof row !== 'object') return false;
  const keys = (sub || []).filter((q) => TEXT.has(q.t)).map((q) => q.k);
  if (!keys.length) return ref.some((r) => json(r) === json(row));
  if (keys.every((q) => !row[q])) return false;
  return ref.some((r) => keys.every((q) => String(row[q] ?? '') === String(r[q] ?? '')));
};

/** Penanda per baris daftar k: true bila baris itu masih contoh. Saat sample false daftar tidak diperiksa. */
export const sampleRows = (D: DocDef, s: St, k: string): boolean[] => {
  const v = s.data[k];
  if (!Array.isArray(v)) return [];
  const ref = D.sample[k];
  if (!s.sample || !Array.isArray(ref)) return v.map(() => false);
  return v.map((r) => sampleRow(r, ref, fieldOf(D, k)?.sub));
};

/* nilai contoh semua dokumen untuk kolom FIKTIF */
let ALL: Map<string, Set<string>> | null = null;
const allSamples = () => {
  if (!ALL) {
    ALL = new Map(FIKTIF.map((k) => [k, new Set<string>()]));
    for (const D of DOCS) for (const k of FIKTIF) if (!empty(D.sample[k]) && k !== 'logo') ALL.get(k)!.add(json(D.sample[k]));
  }
  return ALL;
};

/** Apakah kolom k (boleh kolom tersembunyi yang tidak ada di formulir) masih berisi data contoh. */
export const isSample = (D: DocDef, s: St, k: string): boolean => {
  const v = s.data[k];
  if (empty(v)) return false;
  if (k === 'logo') return sampleLogo(v);
  if (!s.sample) return FIKTIF.includes(k) && allSamples().get(k)!.has(json(v));
  if (NETRAL.includes(k) || !(k in D.sample)) return false;
  if (Array.isArray(v)) return sampleRows(D, s, k).some(Boolean);
  return json(v) === json(D.sample[k]);
};

/** Semua kunci data (termasuk yang tidak tampil di formulir) yang masih berisi data contoh. */
export const sampleKeys = (D: DocDef, s: St): Set<string> => {
  const ks = new Set([...fields(D).map((x) => x.f.k), ...Object.keys(s.data)]);
  return new Set([...ks].filter((k) => isSample(D, s, k)));
};

/** Kolom formulir yang masih berisi data contoh, urut sesuai formulir. */
export const sampleFields = (D: DocDef, s: St): SampleField[] =>
  fields(D).filter(({ f }) => isSample(D, s, f.k)).map(({ f, sec }) => {
    let path = f.k;
    if (f.t === 'list') {
      const i = sampleRows(D, s, f.k).indexOf(true);
      const q = f.sub?.find((x) => TEXT.has(x.t)) || f.sub?.[0];
      if (i >= 0 && q) path = `${f.k}.${i}.${q.k}`;
    }
    return { k: f.k, l: labelOf(D, f, sec), sec, path };
  });

/** Teks dialog: maksimal 5 label, sisanya "dan N lainnya", ditambah peringatan rekening. */
export const sampleMessage = (L: SampleField[]): string => {
  const names = L.map((x) => x.l);
  const head = names.slice(0, 5).join(', ') + (names.length > 5 ? `, dan ${names.length - 5} lainnya` : '');
  const bank = L.some((x) => BANK.includes(x.k)) ? ' Nomor rekening di dokumen ini bukan rekeningmu.' : '';
  return `Kolom berikut masih berisi data contoh: ${head}.${bank}`;
};

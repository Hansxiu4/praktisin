/* Cadangan draf sebagai file .praktisin.json: ekspor keadaan dokumen (termasuk gambar) dan impor
   dengan validasi Zod. TypeScript murni, tanpa React. */
import { z } from 'zod';
import { getDoc } from '@/lib/documents/registry';
import { fresh, layout } from '@/lib/documents/state';
import type { DocDef, DocState } from '@/lib/documents/types';
import { FONT_KEYS } from '@/lib/engine/fonts';

export const DRAFT_FORMAT = 'praktisin-draf';
export const DRAFT_VERSION = 1;
export const DRAFT_EXT = '.praktisin.json';
/** Batas ukuran file draf yang diimpor. */
export const DRAFT_MAX_BYTES = 15 * 1024 * 1024;

export class DraftError extends Error {}

const SAFE_IMG = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

const Envelope = z.object({
  format: z.string(),
  version: z.unknown(),
  doc: z.string(),
  savedAt: z.string().optional(),
  state: z.unknown(),
});

const State = z.object({
  v: z.literal(1),
  tpl: z.string().max(60),
  accent: z.string().regex(/^#[0-9a-fA-F]{3,8}$/).nullable(),
  font: z.enum(FONT_KEYS as [string, ...string[]]).nullable(),
  logoSize: z.number().finite().min(8).max(200),
  paper: z.string().max(20),
  show: z.record(z.string(), z.boolean()),
  data: z.record(z.string(), z.unknown()),
  sample: z.boolean(),
});

/** Semua nilai gambar (objek dengan src) harus data URL gambar raster yang aman. */
const imagesOk = (v: unknown, depth = 0): boolean => {
  if (depth > 8) return false;
  if (Array.isArray(v)) return v.every((x) => imagesOk(x, depth + 1));
  if (v && typeof v === 'object') {
    const src = (v as { src?: unknown }).src;
    if (src !== undefined && src !== '' && (typeof src !== 'string' || !SAFE_IMG.test(src))) return false;
    return Object.values(v).every((x) => imagesOk(x, depth + 1));
  }
  return true;
};

/** Isian berbentuk daftar harus daftar objek, dan gambar harus objek (draf rusak seperti items:"abc" membuat
    tata letak gagal). */
const shapeOk = (D: DocDef, data: Record<string, unknown>): boolean =>
  D.form.every((sec) => sec.f.every((f) => {
    const v = data[f.k];
    if (v == null) return true;
    if (f.t === 'list') return Array.isArray(v) && v.every((r) => !!r && typeof r === 'object' && !Array.isArray(r));
    if (f.t === 'image') return v === '' || (typeof v === 'object' && !Array.isArray(v));
    return true;
  }));

/** Periksa keadaan dokumen dari luar aplikasi (file impor atau draf tersimpan) dengan aturan yang sama.
    Mengembalikan keadaan portabel, atau null bila rusak. Tata letak ikut dicoba agar draf yang lolos skema
    tetapi tetap membuat pratinjau gagal juga ditolak. */
export const checkState = (id: string, raw: unknown): DocState | null => {
  const D = getDoc(id);
  if (!D) return null;
  const st = State.safeParse(raw);
  const s = st.success ? st.data : null;
  if (!s || !D.tpls.some((t) => t.id === s.tpl) || !D.paper.some(([k]) => k === s.paper)
    || Object.keys(s.show).some((k) => !(k in D.show)) || !imagesOk(s.data) || !shapeOk(D, s.data)) return null;
  const out = portableState(s as DocState);
  try {
    layout(id, withDefaults(id, out));
  } catch {
    return null;
  }
  return out;
};

/** Baca draf tersimpan (IndexedDB atau draf lama), lebih longgar daripada impor file: pilihan tampilan yang tidak
    dikenal atau tidak sah (tpl, paper, font, accent, logoSize, kunci show) diganti bawaan dokumen di memori.
    Tetap rusak (null): bukan objek, v bukan 1, data bukan objek, kolom daftar bukan daftar objek, gambar tidak aman,
    atau tata letak gagal. notice: tpl, paper, atau font diganti (pengguna perlu diberi tahu). */
export const repairState = (id: string, raw: unknown): { state: DocState; notice: boolean } | null => {
  const D = getDoc(id);
  const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
  if (!D || !obj(raw) || raw.v !== 1 || !obj(raw.data)) return null;
  const data = raw.data;
  if (!imagesOk(data) || !shapeOk(D, data)) return null;
  const f = fresh(id);
  const tplOk = D.tpls.some((t) => t.id === raw.tpl);
  const paperOk = D.paper.some(([k]) => k === raw.paper);
  const fontOk = raw.font == null || (typeof raw.font === 'string' && (FONT_KEYS as readonly string[]).includes(raw.font));
  const accentOk = typeof raw.accent === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(raw.accent);
  const ls = raw.logoSize;
  const lsOk = typeof ls === 'number' && Number.isFinite(ls) && ls >= 8 && ls <= 200;
  const show = { ...f.show };
  if (obj(raw.show)) for (const [k, v] of Object.entries(raw.show)) if (k in D.show && typeof v === 'boolean') show[k] = v;
  const state: DocState = portableState({
    v: 1,
    tpl: tplOk ? (raw.tpl as string) : f.tpl,
    accent: accentOk ? (raw.accent as string) : null,
    font: fontOk ? ((raw.font as string | null | undefined) ?? null) : null,
    logoSize: lsOk ? ls : f.logoSize,
    paper: paperOk ? (raw.paper as string) : f.paper,
    show,
    data,
    sample: typeof raw.sample === 'boolean' ? raw.sample : false,
  });
  try {
    layout(id, withDefaults(id, state));
  } catch {
    return null;
  }
  return { state, notice: !tplOk || !paperOk || !fontOk };
};

/** Lengkapi keadaan tersimpan dengan kolom dan opsi tampilan bawaan yang belum ada (draf dari versi lama). */
export const withDefaults = (id: string, s: DocState): DocState => {
  const f = fresh(id);
  return { ...s, data: { ...fresh(id, true).data, ...s.data }, show: { ...f.show, ...s.show } };
};

/** Keadaan yang disimpan ke file (tanpa status sesi). */
export const portableState = (s: DocState): DocState => {
  const { v, tpl, accent, font, logoSize, paper, show, data, sample } = s;
  return JSON.parse(JSON.stringify({ v, tpl, accent, font, logoSize, paper, show, data, sample }));
};

/** Isi file draf (JSON berindentasi agar mudah dibaca). */
export const exportDraft = (id: string, s: DocState, now = new Date()): string =>
  JSON.stringify({ format: DRAFT_FORMAT, version: DRAFT_VERSION, doc: id, savedAt: now.toISOString(), state: portableState(s) }, null, 2);

/** Baca file draf untuk dokumen id. Melempar DraftError dengan pesan yang bisa ditampilkan. */
export const importDraft = (id: string, text: string): DocState => {
  const D = getDoc(id);
  if (!D) throw new DraftError('Jenis dokumen tidak dikenal.');
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new DraftError('File rusak atau bukan draf Praktisin.');
  }
  const env = Envelope.safeParse(raw);
  if (!env.success || env.data.format !== DRAFT_FORMAT) throw new DraftError('File ini bukan draf Praktisin.');
  const ver = env.data.version;
  if (ver !== DRAFT_VERSION) throw new DraftError(`Versi draf (${typeof ver === 'number' || typeof ver === 'string' ? ver : '?'}) tidak dikenali. File mungkin dibuat oleh versi Praktisin yang lebih baru.`);
  if (env.data.doc !== id) {
    const other = getDoc(env.data.doc);
    throw new DraftError(other
      ? `File ini berisi draf ${other.short}, bukan ${D.short}. Buka editor ${other.short} untuk mengimpornya.`
      : 'Jenis dokumen di file ini tidak dikenali.');
  }
  const s = checkState(id, env.data.state);
  if (!s) throw new DraftError('Isi draf rusak atau tidak lengkap, jadi tidak bisa dimuat.');
  return s;
};

/** Baca File dari input unggah, dengan batas ukuran. */
export const readDraftFile = async (id: string, f: File): Promise<DocState> => {
  if (f.size > DRAFT_MAX_BYTES) throw new DraftError('Ukuran file melebihi 15 MB.');
  return importDraft(id, await f.text());
};

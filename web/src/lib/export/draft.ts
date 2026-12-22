/* Cadangan draf sebagai file .praktisin.json: ekspor keadaan dokumen (termasuk gambar) dan impor
   dengan validasi Zod. TypeScript murni, tanpa React. */
import { z } from 'zod';
import { getDoc } from '@/lib/documents/registry';
import type { DocState } from '@/lib/documents/types';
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
  const st = State.safeParse(env.data.state);
  const s = st.success ? st.data : null;
  if (!s || !D.tpls.some((t) => t.id === s.tpl) || !D.paper.some(([k]) => k === s.paper)
    || Object.keys(s.show).some((k) => !(k in D.show)) || !imagesOk(s.data))
    throw new DraftError('Isi draf rusak atau tidak lengkap, jadi tidak bisa dimuat.');
  return portableState(s as DocState);
};

/** Baca File dari input unggah, dengan batas ukuran. */
export const readDraftFile = async (id: string, f: File): Promise<DocState> => {
  if (f.size > DRAFT_MAX_BYTES) throw new DraftError('Ukuran file melebihi 15 MB.');
  return importDraft(id, await f.text());
};

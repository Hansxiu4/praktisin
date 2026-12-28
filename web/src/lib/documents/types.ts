import type { Doc, DocData } from '@/lib/engine/doc';

export type IconName =
  | 'receipt-text' | 'building-2' | 'user-round' | 'list' | 'landmark' | 'pen-line' | 'receipt' | 'file-text'
  | 'calendar' | 'truck' | 'shopping-bag' | 'calculator' | 'id-card' | 'briefcase' | 'graduation-cap' | 'award' | 'file-badge';

export type FieldType = 'text' | 'area' | 'select' | 'money' | 'qty' | 'image' | 'list' | 'sum' | 'date' | 'tel' | 'email';

export interface Field {
  k: string;
  l: string;
  t: FieldType;
  /** wajib */
  r?: 1;
  /** wajib bila kolom lain ini juga kosong */
  r1?: string;
  /** setengah lebar */
  w?: 1;
  /** lebar di grid item (1 = sempit, 2 = sedang) */
  s?: number;
  p?: string;
  max?: number;
  rows?: number;
  h?: string;
  /** isian opsional yang tampil sebagai tombol tambah */
  more?: 1;
  /** sub-kolom opsional di item */
  opt?: 1;
  /** tanggal harus sama atau setelah kolom ini */
  after?: string;
  o?: [string, string][];
  im?: 'numeric' | 'decimal';
  words?: 1;
  change?: 1;
  sig?: 1;
  photo?: 1;
  /* list */
  sub?: Field[];
  add?: string;
  money?: boolean;
  /* sum */
  tax?: boolean;
}

export interface Section {
  id: string;
  t: string;
  i: IconName;
  opt?: 1;
  f: Field[];
}

export type StyleKey = 'minimal' | 'modern' | 'corporate' | 'classic' | 'elegant' | 'formal';

export interface Template {
  id: string;
  name: string;
  st: StyleKey;
  accent: string;
  font: string;
  hf?: string;
}

export type CategoryKey = 'bisnis' | 'pekerjaan' | 'pendidikan' | 'administrasi';
export type ColorKey = 'indigo' | 'navy' | 'teal' | 'emerald' | 'maroon' | 'orange' | 'violet' | 'black';
/** Tool punya warna tambahan yang tidak ditawarkan sebagai aksen dokumen. */
export type WarnaTool = ColorKey | 'pink' | 'amber' | 'sky' | 'red' | 'lime' | 'fuchsia' | 'blue' | 'rose' | 'cyan' | 'brown' | 'purple' | 'green' | 'slate' | 'olive';

export interface DocDef {
  /** id internal (dipakai juga untuk kunci draf) */
  id: string;
  /** slug URL di /buat/[slug] */
  slug: string;
  live: boolean;
  top?: 1;
  name: string;
  short: string;
  icon: IconName;
  col: ColorKey;
  cat: CategoryKey[];
  keys: string;
  desc: string;
  lead: string;
  rel: string[];
  no?: string;
  paper: [string, string][];
  show: Record<string, [string, number]>;
  tpls: Template[];
  form: Section[];
  sample: DocData;
  file: (x: DocData) => string;
  layout: (d: Doc, st: StyleKey) => void;
  /** margin halaman khusus (surat memakai 54) */
  margin?: number;
}

export interface DocState {
  v: 1;
  tpl: string;
  accent: string | null;
  font: string | null;
  logoSize: number;
  paper: string;
  show: Record<string, boolean>;
  data: DocData;
  sample: boolean;
  /* status sesi (tidak disimpan) */
  dirty?: boolean;
  saved?: boolean;
  touched?: boolean;
  loaded?: boolean;
  /** id draf yang sedang dibuka (lib/drafts); kosong berarti simpan berikutnya membuat draf baru */
  draft?: string;
  /** updatedAt draf itu saat dibuka atau terakhir disimpan dari tab ini (deteksi perubahan dari tab lain) */
  draftAt?: number;
}

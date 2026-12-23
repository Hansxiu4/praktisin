/* Tindakan dokumen yang tidak bergantung pada React: salin data ke dokumen terkait,
   dokumen baru dengan nomor berikutnya, dan memilih template. */
import { calc } from '@/lib/engine/calc';
import { sampleKeys, sampleRows } from '@/lib/documents/sample';
import { fresh, clone } from '@/lib/documents/state';
import { getDoc } from '@/lib/documents/registry';
import type { DocState } from '@/lib/documents/types';
import { numberKey } from '@/lib/drafts';
import { getState, peekState, pickEarly, setState } from '@/lib/store';

const CARRY = ['logo', 'biz', 'bizPic', 'bizAddr', 'bizPhone', 'bizEmail', 'cust', 'custCo', 'custAddr', 'custPhone', 'custEmail', 'items', 'cur', 'signer', 'signImg', 'role', 'place', 'name', 'email', 'phone', 'addr', 'edu'];

/** Sama dengan nilai kosong tujuan: tidak dihitung sebagai data yang disalin (mis. cur IDR bawaan). */
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Keadaan baru dokumen tujuan berisi data asli yang cocok dari dokumen asal. Murni: store tidak diubah.
    - Tujuan belum pernah diisi: mulai dari formulir kosong.
    - Tujuan sudah berisi (draf tersimpan atau perubahan): mulai dari nextDocument tujuan (identitas dan tampilan
      tetap, nomor naik), sehingga pelanggan, item, jumlah, dan keterangan draf lama tidak ikut dan id draf dilepas.
    Nilai yang masih contoh tidak ikut; baris daftar contoh dibuang. null bila asal tidak punya data asli untuk disalin.
    used: nomor draf tujuan yang sudah terpakai (usedNumbers), dilewati oleh nomor otomatis. */
export const carryState = (from: string, to: string, used?: ReadonlySet<string>): DocState | null => {
  const a = peekState(from);
  const b = getState(to);
  const F = getDoc(from);
  if (!a || !F || !a.touched) return null;
  const left = sampleKeys(F, a);
  const E = fresh(to, true).data, A = a.data, c = clone(A);
  const vals: [string, unknown][] = [];
  const put = (q: string, v: unknown) => {
    if (!same(v, E[q])) vals.push([q, v]);
  };
  for (const q of CARRY) {
    if (!(q in E) || !c[q]) continue;
    if (Array.isArray(c[q])) {
      const flag = sampleRows(F, a, q);
      const rows = c[q].filter((_: unknown, i: number) => !flag[i]);
      if (rows.length) put(q, rows);
    } else if (!left.has(q)) put(q, c[q]);
  }
  if (to === 'kuitansi' && A.items) {
    const rowsReal = !sampleRows(F, a, 'items').some(Boolean);
    if (rowsReal && (A.cur || 'IDR') === 'IDR') put('amount', calc(A).total || '');
    if (from === 'invoice' && A.no && !left.has('no')) put('for', 'Pembayaran invoice ' + A.no);
    if (A.signer && !left.has('signer')) put('receiver', A.signer);
    const payer = [A.custCo && !left.has('custCo') ? A.custCo : '', A.cust && !left.has('cust') ? A.cust : ''].find(Boolean);
    if (payer) put('custCo', payer);
  }
  if (!vals.length) return null;
  const n = b.touched ? nextDocument(to, used) : fresh(to, true);
  if (n.data.no) n.data.no = freeNumber(String(n.data.no), used);
  for (const [q, v] of vals) n.data[q] = v;
  return { ...n, touched: true, dirty: true };
};

/** Terapkan carryState ke store (editor dipasang ulang). true bila ada data asli yang disalin. */
export const carry = (from: string, to: string): boolean => {
  const n = carryState(from, to);
  if (n) setState(to, n);
  return !!n;
};

const KEEP = ['logo', 'biz', 'bizPic', 'bizAddr', 'bizPhone', 'bizEmail', 'bank', 'rek', 'an', 'payNote', 'terms', 'signer', 'role', 'signImg', 'receiver', 'place', 'cashier', 'cur', 'taxName'];

/* kelompok angka yang berupa tahun (19xx/20xx) atau tanggal (20YYMM, 20YYMMDD) */
const DATEISH = /^(?:(?:19|20)\d\d|20\d\d(?:0[1-9]|1[0-2])|20\d\d(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01]))$/;

/** Nomor dokumen berikutnya: naikkan kelompok angka urut, abaikan tahun atau tanggal, pertahankan nol di depan.
    Mis. INV/2026/0007 -> INV/2026/0008, 007/SPH/I/2027 -> 008/SPH/I/2027, INV-0999 -> INV-1000. */
export const nextNumber = (no: string): string => {
  const g = [...no.matchAll(/\d+/g)].map((m) => ({ s: m[0], i: m.index }));
  if (!g.length) return no;
  const real = g.filter((x) => !DATEISH.test(x.s));
  let t = g[g.length - 1];
  if (real.length && real[0] === g[0] && g[0].i === 0 && no[g[0].s.length] === '/') t = g[0];
  else if (real.length) t = real.reduce((p, x) => (x.s.length >= p.s.length ? x : p));
  const v = String(BigInt(t.s) + BigInt(1)).padStart(t.s.length, '0');
  return no.slice(0, t.i) + v + no.slice(t.i + t.s.length);
};

/** Nomor no, dinaikkan sampai tidak ada di used (berisi numberKey, dari usedNumbers). Nomor tanpa angka diberi
    akhiran -2, -3, dan seterusnya. Paling banyak used.size + 1 percobaan: setiap percobaan menghasilkan nomor lain. */
export const freeNumber = (no: string, used?: ReadonlySet<string>): string => {
  let n = no;
  if (!used || !numberKey(no)) return n;
  for (let i = 0; i <= used.size && used.has(numberKey(n)); i++) n = /\d/.test(n) ? nextNumber(n) : n.trimEnd() + '-2';
  return n;
};

/** Dokumen baru dari dokumen terakhir: identitas asli tetap (diperiksa per kolom), kolom contoh dikosongkan,
    nomor asli dinaikkan; nomor contoh diganti nomor awal. Nomor di used (draf tersimpan) dilewati. */
export const nextDocument = (id: string, used?: ReadonlySet<string>): DocState => {
  const o = getState(id);
  const D = getDoc(id);
  const n = fresh(id, true);
  const left = D ? sampleKeys(D, o) : new Set<string>();
  KEEP.forEach((k) => { if (k in n.data && o.data[k] && !left.has(k)) n.data[k] = clone(o.data[k]); });
  if (o.data.no && !left.has('no')) n.data.no = nextNumber(String(o.data.no));
  if (n.data.no) n.data.no = freeNumber(String(n.data.no), used);
  Object.assign(n, { tpl: o.tpl, accent: o.accent, font: o.font, paper: o.paper, show: o.show, logoSize: o.logoSize });
  return n;
};

/** Kosongkan formulir dengan tetap memakai tampilan saat ini. */
export const emptyDocument = (id: string): DocState => {
  const o = getState(id);
  const n = fresh(id, true);
  Object.assign(n, { tpl: o.tpl, accent: o.accent, font: o.font, paper: o.paper, show: o.show });
  return n;
};

/** Pilih template untuk sebuah dokumen tanpa menghapus data (juga data draf yang belum selesai dimuat). */
export const chooseTemplate = (id: string, tid: string): string => {
  const S = getState(id);
  pickEarly(id, tid);
  setState(id, { ...S, tpl: tid, accent: null, font: null, dirty: S.touched || S.dirty });
  return getDoc(id)?.tpls.find((q) => q.id === tid)?.name || tid;
};

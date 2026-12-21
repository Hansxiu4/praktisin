/* Tindakan dokumen yang tidak bergantung pada React: salin data ke dokumen terkait,
   dokumen baru dengan nomor berikutnya, dan memilih template. */
import { calc } from '@/lib/engine/calc';
import { fresh, clone } from '@/lib/documents/state';
import { getDoc } from '@/lib/documents/registry';
import type { DocState } from '@/lib/documents/types';
import { getState, peekState, setState, bumpGen } from '@/lib/store';

const CARRY = ['logo', 'biz', 'bizPic', 'bizAddr', 'bizPhone', 'bizEmail', 'cust', 'custCo', 'custAddr', 'custPhone', 'custEmail', 'items', 'cur', 'signer', 'signImg', 'role', 'place', 'name', 'email', 'phone', 'addr', 'edu'];

/** Bawa data yang cocok ke dokumen berikutnya, hanya bila tujuan belum pernah diisi. Mengembalikan true bila ada data yang disalin. */
export const carry = (from: string, to: string): boolean => {
  const a = peekState(from);
  const b = getState(to);
  if (!a || b.touched || !a.touched) return false;
  const n = fresh(to, true), A = a.data, B = n.data, c = clone(A);
  let k = 0;
  for (const q of CARRY)
    if (q in B && c[q]) {
      B[q] = c[q];
      k++;
    }
  if (to === 'kuitansi' && A.items) {
    B.amount = (A.cur || 'IDR') === 'IDR' ? calc(A).total : '';
    B.for = from === 'invoice' ? 'Pembayaran invoice ' + A.no : '';
    B.receiver = A.signer || '';
    B.custCo = A.custCo || A.cust || '';
  }
  if (k) {
    n.touched = n.dirty = true;
    setState(to, n);
    return true;
  }
  return false;
};

const KEEP = ['logo', 'biz', 'bizPic', 'bizAddr', 'bizPhone', 'bizEmail', 'bank', 'rek', 'an', 'payNote', 'terms', 'signer', 'role', 'signImg', 'receiver', 'place', 'cashier', 'cur', 'taxName'];

/** Dokumen baru dari dokumen terakhir: identitas tetap, nomor dinaikkan. */
export const nextDocument = (id: string): DocState => {
  const o = getState(id);
  const n = fresh(id, true);
  if (!o.sample) KEEP.forEach((k) => { if (k in n.data && o.data[k]) n.data[k] = o.data[k]; });
  if (!o.sample && o.data.no) {
    const no = String(o.data.no), re = no.includes('/') ? /\d+/ : /\d+(?=\D*$)/;
    n.data.no = no.replace(re, (m) => String(+m + 1).padStart(m.length, '0'));
  }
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

/** Pilih template untuk sebuah dokumen tanpa menghapus data. */
export const chooseTemplate = (id: string, tid: string): string => {
  const S = getState(id);
  S.tpl = tid;
  S.accent = S.font = null;
  if (S.touched) S.dirty = true;
  bumpGen(id);
  return getDoc(id)?.tpls.find((q) => q.id === tid)?.name || tid;
};

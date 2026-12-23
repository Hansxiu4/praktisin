import { calc } from '@/lib/engine/calc';
import type { Doc, DocData } from '@/lib/engine/doc';
import { money, qty } from '@/lib/engine/format';
import { date, head, itemTable, muat, pas, sumRows, totals, tulis } from './kit';
import { f, fBiz, fItems, ph, tpl } from './shared';
import type { DocDef } from './types';

/** Struk kasir 80 mm: satu halaman panjang yang tingginya mengikuti isi. */
function struk(d: Doc): void {
  const x = d.data, W = d.W, m = d.m, c = calc(x), K = '#111111', o = { z: 8.2, c: K };
  const dash = () => { d.y += 5; d.ln(m, d.y, W - m, d.y, K, 0.7, '2 2'); d.y += 6; };
  const lr = (l: string, r: string, b?: number, z = 8.2) => {
    const iw = W - 2 * m, lw = d.width(d.clean(l), z, b), rw = d.width(d.clean(r), z, b), uang = /^-?Rp/.test(r);
    if (lw + rw + 6 <= iw) {
      d.text(l, m, d.y + z, { z, c: K, b });
      d.text(r, W - m, d.y + z, { z, c: K, b, a: 'r' });
    } else if (uang && iw - rw - 6 >= 60) {
      d.text(r, W - m, d.y + z, { z, c: K, b, a: 'r' });
      d.y += muat(d, l, m, d.y + z, iw - rw - 6, { z, c: K, b, tetap: true });
    } else if (uang) {
      /* nominal tidak boleh terbelah: label di atas, nominal di baris berikutnya */
      d.y += muat(d, l, m, d.y + z, iw, { z, c: K, b, tetap: true }) + z * 1.4;
      muat(d, r, W - m, d.y + z, iw, { z, c: K, b, a: 'r' });
    } else {
      d.text(l, m, d.y + z, { z, c: K, b });
      d.y += tulis(d, pas(d, r, iw - lw - 6, { z, b, tetap: true }), W - m, d.y + z, { c: K, b, a: 'r' });
    }
    d.y += z * 1.55;
  };
  d.fixed = true;
  d.y = 14;
  if (x.logo) { d.logo(x.logo, W / 2, d.y, 30, { a: 'c' }); d.y += 38; }
  d.flow(x.biz, { z: 12, b: 700, c: K, a: 'c', lh: 16 });
  d.flow(x.bizAddr, { ...o, a: 'c', lh: 11.5 });
  d.flow(x.bizPhone, { ...o, a: 'c', lh: 11.5 });
  dash();
  if (x.no) lr('No.', x.no);
  lr('Tanggal', date(x.date));
  if (x.cashier) lr('Kasir', x.cashier);
  if (x.cust) lr('Pelanggan', x.cust);
  dash();
  ((x.items || []) as DocData[]).filter((i) => i.name || +i.price).forEach((i) => {
    d.flow(i.name || '—', { ...o, b: 700, lh: 12 });
    lr(`${qty(i.qty)} ${i.unit || ''} × ${money(i.price)}`, money((+i.qty || 0) * (+i.price || 0)));
  });
  dash();
  sumRows(x, c, 'IDR').forEach((r) => lr(r[0], r[1]));
  lr('TOTAL', money(c.total), 700, 11);
  const paid = +x.paid || 0;
  if (paid) {
    lr('Uang diterima', money(paid));
    lr(paid >= c.total ? 'Kembalian' : 'Kurang bayar', money(Math.abs(paid - c.total)), 700);
  }
  dash();
  if (d.cfg.show.notes) d.flow(x.notes, { ...o, a: 'c', lh: 11.5 });
  d.H = Math.max(260, d.y + 16);
}

export const nota: DocDef = {
  id: 'nota', slug: 'nota-penjualan', live: true, name: 'Nota Penjualan', short: 'Nota Penjualan', icon: 'shopping-bag', col: 'maroon', cat: ['bisnis'],
  keys: 'struk toko kasir bon jualan warung kembalian',
  desc: 'Catat transaksi penjualan dan buat nota siap cetak.',
  lead: 'Masukkan barang dan uang diterima, kembaliannya dihitung otomatis.',
  rel: ['kuitansi', 'invoice', 'suratjalan'], no: 'NT-0001',
  paper: [['A5', 'A5 tegak'], ['80', 'Struk kasir 80 mm'], ['A4', 'A4']],
  show: { notes: ['Pesan penutup', 1] },
  tpls: [tpl('modern', 'Modern', 'modern', '#9F1239'), tpl('minimal', 'Minimal', 'minimal', '#111827', 'inter'), tpl('corporate', 'Corporate', 'corporate', '#4F46E5')],
  form: [
    { id: 'info', t: 'Informasi transaksi', i: 'shopping-bag', f: [f('no', 'Nomor transaksi', 'text', { w: 1, r: 1, max: 40 }), f('date', 'Tanggal transaksi', 'date', { w: 1, r: 1 }), f('cust', 'Nama pelanggan', 'text', { w: 1, max: 50, p: 'Opsional' }), f('cashier', 'Kasir', 'text', { w: 1, max: 40, p: 'Opsional' })] },
    fBiz({ t: 'Identitas toko', n: 'Nama toko' }),
    fItems({ t: 'Daftar barang', n: 'Nama barang', p: ph + 'Kopi susu', tax: true }),
    { id: 'paid', t: 'Pembayaran', i: 'calculator', f: [f('paid', 'Uang diterima', 'money', { change: 1 })] },
    { id: 'notes', t: 'Pesan penutup', i: 'pen-line', opt: 1, f: [f('notes', 'Pesan', 'area', { rows: 2, max: 300 })] },
  ],
  sample: { logo: { sample: 3 }, biz: 'Toko Sari Rasa', bizAddr: 'Jl. Kenanga No. 12, Yogyakarta 55221', bizPhone: '0815-5550-0119', bizEmail: '', no: 'NT-0127', date: '2027-01-16', cust: 'Ibu Ratna', cashier: 'Sinta', items: [{ name: 'Keripik Tempe 250 g', desc: '', qty: 3, unit: 'bungkus', price: 22000 }, { name: 'Bakpia Kacang Hijau', desc: 'Isi 20', qty: 2, unit: 'kotak', price: 45000 }, { name: 'Kopi Bubuk Robusta', desc: '200 g', qty: 1, unit: 'bungkus', price: 38000 }], discType: 'nominal', disc: 4000, taxOn: false, taxName: 'PPN', tax: '', fee: 0, feeName: 'Biaya tambahan', paid: 200000, notes: 'Terima kasih sudah berbelanja. Barang yang sudah dibeli dapat ditukar dalam 2 hari dengan menunjukkan nota.' },
  file: (x) => 'Nota ' + (x.no || ''),
  layout: (d, st) => {
    const x = d.data, cur = 'IDR';
    if (d.cfg.paper === '80') return struk(d);
    head(d, st, { title: 'Nota Penjualan', no: x.no, to: x.cust ? { label: 'Pelanggan', name: x.cust, lines: [] } : null, metas: ([['Tanggal', date(x.date)], ['Kasir', x.cashier]] as [string, string][]).filter((m) => m[1]) });
    const { c } = itemTable(d, st);
    const paid = +x.paid || 0, rows = sumRows(x, c, cur);
    d.y = totals(d, st, rows, ['Total', money(c.total, cur)], { w: Math.min(230, d.iw * 0.66) }) + 6;
    if (paid) {
      const w = Math.min(230, d.iw * 0.66), X = d.W - d.m - w, p = st === 'modern' || st === 'corporate' ? 12 : 0, ok = paid >= c.total;
      d.need(40);
      for (const [l, v] of [['Uang diterima', money(paid)], [ok ? 'Kembalian' : 'Kurang bayar', money(Math.abs(paid - c.total))]]) {
        d.text(l, X + p, d.y + 12, { z: 9.3, c: d.mute });
        muat(d, v, X + w - p, d.y + 12, w - 2 * p - d.width(l, 9.3) - 6, { z: 9.3, b: 700, c: d.ink, a: 'r' });
        d.y += 17;
      }
    }
    d.y += 16;
    if (d.cfg.show.notes && x.notes) d.flow(x.notes, { z: 8.6, lh: 12.8, c: d.mute, a: 'c' });
  },
};

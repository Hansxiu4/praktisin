import { money, terbilang } from '@/lib/engine/format';
import { head, heading, itemTable, sign, signExtra, sumRows, toBlock, totals, totalsH, date } from './kit';
import { BIZ, CUR_FIELD, CUST, ITEMS, PAP, f, fBiz, fCust, fItems, fSign, tpl } from './shared';
import type { DocDef } from './types';

export const invoice: DocDef = {
  id: 'invoice', slug: 'invoice', live: true, top: 1, name: 'Invoice Generator', short: 'Invoice', icon: 'receipt-text', col: 'indigo', cat: ['bisnis'],
  keys: 'tagihan faktur penagihan bill invoice',
  desc: 'Buat tagihan profesional untuk pelanggan dengan perhitungan total otomatis.',
  lead: 'Lengkapi informasi di bawah ini untuk membuat invoice profesional.',
  rel: ['kuitansi', 'suratjalan', 'penawaran'], no: 'INV-0001', paper: PAP,
  show: { due: ['Tanggal jatuh tempo', 1], pay: ['Informasi pembayaran', 1], words: ['Terbilang', 0], notes: ['Catatan dan ketentuan', 1], sign: ['Area tanda tangan', 1] },
  tpls: [tpl('minimal', 'Minimal', 'minimal', '#4F46E5'), tpl('corporate', 'Corporate', 'corporate', '#1E3A8A', 'inter'), tpl('modern', 'Modern', 'modern', '#C2410C'), tpl('classic', 'Classic', 'classic', '#9F1239', 'lora'), tpl('elegant', 'Elegant', 'elegant', '#0F766E', 'inter')],
  form: [
    { id: 'info', t: 'Informasi invoice', i: 'receipt-text', f: [f('no', 'Nomor invoice', 'text', { w: 1, r: 1, p: 'INV-0001', max: 40 }), f('date', 'Tanggal invoice', 'date', { w: 1, r: 1 }), f('due', 'Tanggal jatuh tempo', 'date', { w: 1, more: 1, after: 'date' }), CUR_FIELD] },
    fBiz({ pic: true }), fCust(), fItems(),
    { id: 'pay', t: 'Informasi pembayaran', i: 'landmark', opt: 1, f: [f('bank', 'Nama bank', 'text', { w: 1, p: 'Nama bank', max: 50 }), f('rek', 'Nomor rekening', 'text', { w: 1, p: 'Nomor rekening tujuan', max: 40, im: 'numeric' }), f('an', 'Nama pemilik rekening', 'text', { p: 'Sesuai buku tabungan', max: 60 }), f('payNote', 'Instruksi pembayaran', 'area', { p: 'Contoh: cantumkan nomor invoice pada berita transfer.', max: 600, rows: 2 })] },
    { id: 'notes', t: 'Catatan dan tanda tangan', i: 'pen-line', opt: 1, f: [f('notes', 'Catatan', 'area', { max: 900, rows: 2, p: 'Pesan singkat untuk pelanggan' }), f('terms', 'Syarat dan ketentuan', 'area', { max: 1500, rows: 3, p: 'Ketentuan pembayaran, revisi, atau garansi' }), ...fSign()] },
  ],
  sample: { ...BIZ, ...CUST, no: 'INV-0012', date: '2027-01-15', due: '2027-01-29', cur: 'IDR', items: ITEMS(), discType: 'percent', disc: 0, taxOn: false, taxName: 'PPN', tax: '', fee: 0, feeName: 'Biaya tambahan', bank: 'Bank Contoh Indonesia', rek: '000 1234 5678', an: 'Studio Karya Nusantara', payNote: 'Cantumkan nomor invoice pada berita transfer.', notes: 'Terima kasih atas kepercayaan dan kerja samanya.', terms: 'Pembayaran paling lambat 14 hari setelah tanggal invoice.', signer: 'Raka Pradana', signImg: null },
  file: (x) => 'Invoice ' + (x.no || ''),
  layout: (d, st) => {
    const x = d.data, s = d.cfg.show;
    d.mb = 58;
    d.foot = ['Invoice ' + (x.no || ''), x.biz].filter(Boolean).join('  •  ');
    head(d, st, {
      title: 'Invoice', no: x.no, to: toBlock(x, 'Ditagihkan kepada'),
      metas: ([['Tanggal invoice', date(x.date)], s.due && x.due ? ['Jatuh tempo', date(x.due)] : 0, x.bizPic ? ['Penanggung jawab', x.bizPic] : 0] as ([string, string] | 0)[]).filter((m): m is [string, string] => !!(m && m[1])),
    });
    const { c, cur } = itemTable(d, st);
    const pay = s.pay && (x.bank || x.rek || x.an), box = st === 'corporate' || st === 'modern';
    const rows = sumRows(x, c, cur), total: [string, string] = ['Total tagihan', money(c.total, cur)], estT = totalsH(d, st, rows, total);
    const w = d.iw * 0.47, p = box ? 13 : 0;
    const rek = ([['Bank', x.bank], ['No. rekening', x.rek, 1], ['Atas nama', x.an]] as [string, string, number?][]).filter((r) => r[1]);
    /* tinggi panel rekening yang sebenarnya; 16 pt boleh memakai ruang kosong di atas kaki halaman */
    const tinggi = rek.reduce((a, [, v, big]) => a + d.wrap(v, w - 72 - 2 * p, big ? 11 : 9.4, 700).length * (big ? 16 : 14.5) + 1.5, 22 + 2 * p);
    d.need(Math.max(estT, pay ? Math.max(98, tinggi - 16) : 0));
    const y0 = d.y, pg = d.pages.length;
    let a = y0;
    const e = totals(d, st, rows, total);
    d.y = y0;
    if (pay && d.pages.length === pg) {
      const idx = d.pages[d.pages.length - 1].length;
      a = y0 + (box ? p : 2);
      d.text('Transfer ke rekening', d.m + p, a + 9, { z: 9.5, b: 700, c: d.ink });
      a += 20;
      for (const [l, v, big] of rek) {
        d.text(l, d.m + p, a + 9.4, { z: 9.2, c: d.mute });
        a = d.par(v, d.m + p + 72, a - (big ? 1 : 0), w - 72 - 2 * p, { z: big ? 11 : 9.4, b: 700, c: big ? d.at : d.ink, lh: big ? 16 : 14.5 }) + 1.5;
      }
      if (box) {
        a += p - 6;
        d.pages[d.pages.length - 1].splice(idx, 0, { t: 'r', x: d.m, y: y0, w, h: a - y0, fill: '#F6F8FB', r: 7 } as never);
      }
    }
    d.y = Math.max(a, e) + 18;
    if (s.words && cur === 'IDR') {
      d.flow('Terbilang: ' + terbilang(c.total) + ' rupiah', { z: 9, lh: 13.5, c: d.mute });
      d.y += 10;
    }
    const blocks = ([[s.pay && x.payNote, 'Instruksi pembayaran'], [s.notes && x.notes, 'Catatan'], [s.notes && x.terms, 'Syarat dan ketentuan']] as [string, string][]).filter((b) => b[0]);
    /* catatan di kiri, tanda tangan di kanan; selalu mulai di halaman yang sama */
    const ttd = { pre: 'Hormat kami,', name: x.signer || x.bizPic, role: x.biz, img: x.signImg };
    if (s.sign) d.need(100 + signExtra(d, ttd).extra);
    const yn = d.y, pn = d.pages.length, nw = s.sign ? d.iw * 0.56 : d.iw;
    let ys = 0;
    if (s.sign) ys = sign(d, ttd);
    d.y = yn;
    for (const [v, l] of blocks) {
      heading(d, l);
      d.flow(v, { z: 9, lh: 13.8, w: d.pages.length === pn ? nw : d.iw });
      d.y += 11;
    }
    if (d.pages.length === pn) d.y = Math.max(d.y, ys);
  },
};

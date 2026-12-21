import { capFirst, date, money, terbilang } from '@/lib/engine/format';
import { contact, sign } from './kit';
import { BIZ, f, fBiz, ph, tpl, SIGN_HINT } from './shared';
import type { DocDef } from './types';

export const kuitansi: DocDef = {
  id: 'kuitansi', slug: 'kuitansi', live: true, top: 1, name: 'Kuitansi', short: 'Kuitansi', icon: 'receipt', col: 'emerald', cat: ['bisnis', 'administrasi'],
  keys: 'kwitansi bukti pembayaran tanda terima receipt terbilang',
  desc: 'Buat bukti pembayaran lengkap dengan nominal dan terbilang otomatis.',
  lead: 'Isi nominal, dan terbilangnya akan ditulis otomatis.',
  rel: ['invoice', 'nota', 'suratjalan'], no: 'KWT-0001',
  paper: [['A5L', 'A5 mendatar, 1 lembar'], ['A4', 'A4 tegak, 2 rangkap dengan garis potong']],
  show: { meterai: ['Ruang untuk meterai', 0] },
  tpls: [tpl('classic', 'Classic', 'classic', '#047857', 'inter', 'lora'), tpl('modern', 'Modern', 'modern', '#4F46E5'), tpl('minimal', 'Minimal', 'minimal', '#111827', 'inter')],
  form: [
    { id: 'info', t: 'Informasi kuitansi', i: 'receipt', f: [f('no', 'Nomor kuitansi', 'text', { w: 1, r: 1, max: 40, p: 'KWT-0001' }), f('date', 'Tanggal', 'date', { w: 1, r: 1 }), f('custCo', 'Telah diterima dari', 'text', { r: 1, max: 90, p: 'Nama pembayar atau perusahaan' }), f('amount', 'Nominal pembayaran', 'money', { r: 1, words: 1 }), f('for', 'Untuk pembayaran', 'area', { r: 1, rows: 2, max: 220, p: ph + 'pelunasan jasa desain' }), f('method', 'Metode pembayaran', 'select', { w: 1, o: [['', 'Tidak dicantumkan'], ...['Transfer bank', 'Tunai', 'QRIS', 'Kartu debit', 'Kartu kredit', 'Cek atau giro'].map((s) => [s, s] as [string, string])] }), f('place', 'Lokasi', 'text', { w: 1, p: 'Kota', max: 40 })] },
    fBiz({ t: 'Identitas penerima' }),
    { id: 'sign', t: 'Tanda tangan', i: 'pen-line', opt: 1, f: [f('receiver', 'Nama penerima', 'text', { max: 60, p: 'Nama yang menerima uang' }), f('signImg', 'Gambar tanda tangan (opsional)', 'image', { sig: 1, h: SIGN_HINT })] },
  ],
  sample: { ...BIZ, no: 'KWT-0008', date: '2027-01-20', custCo: 'PT Maju Bersama', amount: 2500000, for: 'Pelunasan jasa desain sesuai Invoice INV-0012', method: 'Transfer bank', place: 'Bandung', receiver: 'Raka Pradana', signImg: null },
  file: (x) => 'Kuitansi ' + (x.no || ''),
  layout: (d, st) => {
    const x = d.data, cur = 'IDR', W = d.W, base = 419.5;
    let rowsN = 0;
    const copies = d.cfg.paper === 'A4';
    const one = (k: number, label: string, gap = 0): number => {
      const m = st === 'classic' ? 40 : st === 'modern' ? 56 : 44, iw = W - 2 * m, z = (n: number) => n * k;
      let y = m - 4;
      rowsN = 0;
      if (st === 'classic') { d.rect(18, 18, W - 36, base - 36, { st: d.at, sw: 1.6 }); d.rect(22.5, 22.5, W - 45, base - 45, { st: d.at, sw: 0.5 }); }
      if (st === 'modern') d.rect(0, 0, 22, base, { fill: d.accent });
      const lh = Math.min(d.cfg.logoSize || 40, 48);
      let lw = 0;
      if (x.logo) lw = d.logo(x.logo, m, y, lh, { mw: 110 }) + 12;
      let a = d.par(x.biz, m + lw, y, iw * 0.6 - lw, { z: 13, b: 700, c: d.ink, lh: 17, max: 2, f: d.hf || d.font });
      for (const s of contact(x)) a = d.par(s, m + lw, a, iw * 0.6 - lw, { z: 8.3, lh: 11.8, c: d.mute, max: 2 });
      d.text('Kuitansi', W - m, y + 21, { z: 25, b: 700, c: d.at, a: 'r', f: d.hf || d.font });
      if (x.no) d.fit('No. ' + x.no, W - m, y + 37, iw * 0.36, { z: 9.5, a: 'r', b: 700, c: d.ink });
      y = Math.max(a, y + (x.logo ? lh : 40)) + 9;
      d.ln(m, y, W - m, y, st === 'minimal' ? d.line : d.at, 1);
      y += z(14);
      const lab = 124;
      const row = (l: string, v: string, o: { box?: number; b?: number } = {}) => {
        const L = d.wrap(v || '', iw - lab - 12 - (o.box ? 20 : 0), z(10.5), o.b || 700), h = Math.max(1, L.length) * z(15);
        if (o.box) d.rect(m + lab + 8, y - 3, iw - lab - 8, h + 8, { fill: d.tint, r: st === 'classic' ? 0 : 6 });
        d.text(l, m, y + z(11), { z: z(9.5), c: d.mute });
        d.text(':', m + lab - 4, y + z(11), { z: z(9.5), c: d.mute });
        L.forEach((s, i) => {
          d.text(s, m + lab + 8 + (o.box ? 10 : 0), y + z(11) + i * z(15), { z: z(10.5), b: o.b || 700, c: d.ink });
          if (!o.box) d.ln(m + lab + 8, y + z(15.5) + i * z(15), W - m, y + z(15.5) + i * z(15), '#CBD5E1', 0.6, '1.5 2');
        });
        y += h + z(o.box ? 14 : 10) + gap;
        rowsN++;
      };
      row('Telah diterima dari', x.custCo);
      const n = +x.amount || 0;
      row('Uang sejumlah', n ? capFirst(terbilang(n)) + ' rupiah' : '', { box: 1 });
      row('Untuk pembayaran', x.for, { b: 400 });
      if (x.method) row('Metode pembayaran', x.method, { b: 400 });
      const by = Math.max(y + 4, base - 126);
      d.rect(m, by + 46, 206, 42, { fill: st === 'minimal' ? null : d.accent, st: st === 'minimal' ? d.at : null, sw: 1.4, r: st === 'classic' ? 0 : 8 });
      d.fit(money(n, cur), m + 103, by + 73, 186, { z: 18, b: 700, a: 'c', c: st === 'minimal' ? d.at : d.on });
      if (label) d.text(label, m, by + 34, { z: 8.5, c: d.mute });
      sign(d, { x: W - m - 190, y: by - 4, w: 190, gap: 58, pre: [x.place, date(x.date)].filter(Boolean).join(', '), name: x.receiver, role: 'Penerima', img: x.signImg });
      if (d.cfg.show.meterai) {
        d.rect(W - m - 186, by + 16, 52, 36, { st: '#94A3B8', sw: 0.8 });
        d.text('Meterai', W - m - 160, by + 37, { z: 8, c: d.mute, a: 'c' });
      }
      return y + 4;
    };
    const L = d.pages[0];
    const run = (l: string) => {
      for (const k of [1, 0.92, 0.84, 0.76]) {
        const n = L.length, e = one(k, l);
        if (e <= base - 122) {
          const g = Math.min(13, (base - 128 - e) / rowsN);
          if (g > 2) { L.length = n; one(k, l, g); }
          return;
        }
        if (k === 0.76) return;
        L.length = n;
      }
    };
    run(copies ? 'Lembar 1: untuk pembayar' : '');
    if (copies) {
      d.oy = 421;
      d.ln(0, -0.5, W, -0.5, '#94A3B8', 0.8, '5 4');
      run('Lembar 2: arsip penerima');
      d.oy = 0;
    }
  },
};

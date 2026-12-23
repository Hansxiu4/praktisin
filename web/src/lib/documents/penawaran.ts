import { money } from '@/lib/engine/format';
import { heading, itemTable, kop, kv, paras, sign, signExtra, sumRows, tanggalSurat, totals } from './kit';
import { BIZ, CUST, ITEMS, PAP, f, fBiz, fItems, ph, tpl, SIGN_HINT } from './shared';
import type { DocDef } from './types';
import type { Doc } from '@/lib/engine/doc';

/** Baris Nomor / Lampiran / Perihal pada surat, dengan tempat-tanggal di kanan baris pertama. */
export const letterMeta = (d: Doc, rows: [string, string][], inkSubject = true): void => {
  const w = 66, gaya = (l: string) => (l === 'Perihal' ? 700 : 400), isi = (l: string, v: string, lebar = d.iw * 0.62) => d.wrap(v, lebar - w, 10, gaya(l));
  const awal = rows.find((r) => r[1]);
  const turun = tanggalSurat(d, awal ? w + d.width(isi(...awal)[0], 10, gaya(awal[0])) : 0);
  for (const [l, v] of rows) {
    if (!v) continue;
    /* nomor surat memakai lebar penuh bila tempat-tanggal sudah punya baris sendiri */
    const b = gaya(l), L = isi(l, v, turun && l === 'Nomor' ? d.iw : undefined);
    d.text(l, d.m, d.y + 10, { z: 10 });
    d.text(':', d.m + w - 8, d.y + 10, { z: 10 });
    L.forEach((t, i) => d.text(t, d.m + w, d.y + 10 + i * 15, { z: 10, b, c: inkSubject && l === 'Perihal' ? d.ink : d.body }));
    d.y += L.length * 15 + 1;
  }
};

export const penawaran: DocDef = {
  id: 'penawaran', slug: 'surat-penawaran', live: true, top: 1, name: 'Surat Penawaran', short: 'Surat Penawaran', icon: 'file-text', col: 'violet', cat: ['bisnis'],
  keys: 'penawaran harga quotation proposal sph',
  desc: 'Susun penawaran harga produk dan jasa dengan format yang rapi.',
  lead: 'Lengkapi penerima, daftar harga, dan ketentuan penawaran.',
  rel: ['invoice', 'suratjalan', 'resmi'], no: '001/SPH/I/2027', paper: PAP, margin: 54,
  show: { valid: ['Masa berlaku', 1], terms: ['Ketentuan pembayaran', 1] },
  tpls: [tpl('modern', 'Modern', 'modern', '#6D28D9'), tpl('formal', 'Formal', 'formal', '#111827', 'lora'), tpl('corporate', 'Corporate', 'corporate', '#0F766E', 'inter')],
  form: [
    { id: 'info', t: 'Informasi surat', i: 'file-text', f: [f('no', 'Nomor surat', 'text', { w: 1, r: 1, max: 50 }), f('date', 'Tanggal', 'date', { w: 1, r: 1 }), f('subject', 'Perihal', 'text', { r: 1, max: 120, p: ph + 'Penawaran jasa desain' }), f('place', 'Kota', 'text', { w: 1, max: 40 }), f('attach', 'Lampiran', 'text', { w: 1, more: 1, max: 40, p: ph + '1 berkas' })] },
    fBiz({ t: 'Kop perusahaan' }),
    { id: 'cust', t: 'Penerima', i: 'user-round', f: [f('custCo', 'Nama penerima atau perusahaan', 'text', { r: 1, max: 80 }), f('cust', 'Untuk perhatian (u.p.)', 'text', { max: 60, p: 'Nama kontak' }), f('custAddr', 'Alamat penerima', 'area', { max: 160, rows: 2 })] },
    { id: 'open', t: 'Pembuka surat', i: 'pen-line', f: [f('open', 'Isi pembuka', 'area', { rows: 4, max: 1500 })] },
    fItems(),
    { id: 'terms', t: 'Ketentuan dan penutup', i: 'calendar', f: [f('valid', 'Masa berlaku penawaran', 'text', { max: 120, p: ph + '30 hari sejak tanggal surat' }), f('payTerms', 'Ketentuan pembayaran', 'area', { rows: 2, max: 500 }), f('lead', 'Waktu pengerjaan', 'text', { more: 1, max: 160 }), f('close', 'Penutup', 'area', { rows: 3, max: 1200 })] },
    { id: 'sign', t: 'Penandatangan', i: 'pen-line', f: [f('signer', 'Nama penandatangan', 'text', { w: 1, r: 1, max: 60 }), f('role', 'Jabatan', 'text', { w: 1, max: 60 }), f('signImg', 'Gambar tanda tangan (opsional)', 'image', { sig: 1, h: SIGN_HINT })] },
  ],
  sample: { ...BIZ, ...CUST, no: '007/SPH/I/2027', date: '2027-01-08', place: 'Bandung', attach: '', subject: 'Penawaran Jasa Desain Identitas Brand', open: 'Dengan hormat,\n\nMenindaklanjuti kebutuhan PT Maju Bersama untuk memperbarui identitas brand, bersama surat ini kami mengajukan penawaran jasa desain dengan rincian sebagai berikut.', cur: 'IDR', items: ITEMS(), discType: 'percent', disc: 0, taxOn: false, taxName: 'PPN', tax: '', fee: 0, feeName: 'Biaya tambahan', valid: '30 hari sejak tanggal surat', payTerms: 'Uang muka 50% saat persetujuan, pelunasan 50% setelah pekerjaan selesai.', lead: '14 hari kerja setelah uang muka diterima', close: 'Demikian penawaran ini kami sampaikan. Kami siap berdiskusi lebih lanjut bila ada penyesuaian yang dibutuhkan. Atas perhatian dan kerja samanya, kami ucapkan terima kasih.', signer: 'Raka Pradana', role: 'Direktur Kreatif', signImg: null },
  file: (x) => 'Surat Penawaran ' + (x.no || ''),
  layout: (d, st) => {
    const x = d.data, s = d.cfg.show;
    d.mb = 48;
    d.foot = ['Penawaran ' + (x.no || ''), x.biz].filter(Boolean).join('  •  ');
    kop(d, st);
    letterMeta(d, [['Nomor', x.no], ['Lampiran', x.attach], ['Perihal', x.subject]]);
    d.y += 14;
    d.flow('Kepada Yth.', { z: 10, lh: 15 });
    d.flow(x.custCo || x.cust, { z: 10, lh: 15, b: 700, c: d.ink });
    if (x.custCo && x.cust) d.flow('u.p. ' + x.cust, { z: 10, lh: 15 });
    d.flow(x.custAddr, { z: 10, lh: 15, w: d.iw * 0.6 });
    d.y += 13;
    paras(d, x.open);
    d.y += 3;
    const { c, cur } = itemTable(d, st);
    d.y = totals(d, st, sumRows(x, c, cur), ['Total penawaran', money(c.total, cur)], { w: 258 }) + 16;
    const L = ([s.valid && x.valid ? ['Masa berlaku', x.valid] : 0, s.terms && x.payTerms ? ['Pembayaran', x.payTerms] : 0, s.terms && x.lead ? ['Pengerjaan', x.lead] : 0] as ([string, string] | 0)[]).filter(Boolean) as [string, string][];
    if (L.length) {
      heading(d, 'Ketentuan penawaran', 50);
      kv(d, L);
      d.y += 10;
    }
    paras(d, x.close);
    const ttd = { pre: 'Hormat kami,', pre2: x.biz, name: x.signer, role: x.role, img: x.signImg };
    d.need(114 + signExtra(d, ttd).extra);
    d.y = sign(d, ttd);
  },
};

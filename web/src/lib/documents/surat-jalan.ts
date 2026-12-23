import { qty } from '@/lib/engine/format';
import type { DocData } from '@/lib/engine/doc';
import { date, head, heading, kindOf, kolomAngka, sign, signExtra } from './kit';
import { BIZ, CUST, PAP, f, fBiz, fItems, lines, ph, tpl } from './shared';
import type { DocDef } from './types';

export const suratjalan: DocDef = {
  id: 'suratjalan', slug: 'surat-jalan', live: true, name: 'Surat Jalan', short: 'Surat Jalan', icon: 'truck', col: 'orange', cat: ['bisnis', 'administrasi'],
  keys: 'delivery order pengiriman barang do kirim ekspedisi',
  desc: 'Buat dokumen pengiriman barang dengan informasi yang lengkap.',
  lead: 'Catat barang, kendaraan, dan penerima untuk setiap pengiriman.',
  rel: ['invoice', 'nota', 'kuitansi'], no: 'SJ-0001', paper: PAP,
  show: { notes: ['Catatan', 1] },
  tpls: [tpl('corporate', 'Corporate', 'corporate', '#C2410C', 'inter'), tpl('minimal', 'Minimal', 'minimal', '#1E3A8A'), tpl('classic', 'Classic', 'classic', '#111827', 'inter')],
  form: [
    { id: 'info', t: 'Informasi pengiriman', i: 'truck', f: [f('no', 'Nomor surat jalan', 'text', { w: 1, r: 1, max: 40 }), f('date', 'Tanggal pengiriman', 'date', { w: 1, r: 1 }), f('driver', 'Nama pengemudi', 'text', { w: 1, max: 50 }), f('plate', 'Nomor kendaraan', 'text', { w: 1, max: 20, p: ph + 'D 1234 XYZ' }), f('po', 'Nomor pesanan', 'text', { w: 1, more: 1, max: 40 }), f('sender', 'Nama pengirim', 'text', { w: 1, max: 50, p: 'Petugas gudang' })] },
    fBiz({ t: 'Pengirim' }),
    { id: 'cust', t: 'Penerima', i: 'user-round', f: [f('custCo', 'Nama penerima', 'text', { r: 1, max: 80 }), f('cust', 'Nama kontak', 'text', { w: 1, max: 60 }), f('custPhone', 'Nomor telepon', 'tel', { w: 1, max: 30 }), f('custAddr', 'Alamat tujuan', 'area', { r: 1, rows: 2, max: 200 })] },
    fItems({ t: 'Daftar barang', n: 'Nama barang', p: ph + 'Kursi kantor', d: 'Keterangan', nomoney: true }),
    { id: 'notes', t: 'Catatan', i: 'pen-line', opt: 1, f: [f('notes', 'Catatan', 'area', { rows: 3, max: 900 })] },
  ],
  sample: { ...BIZ, logo: { sample: 2 }, biz: 'CV Sumber Makmur Interior', bizAddr: 'Jl. Industri Selatan No. 7, Bekasi 17530', bizPhone: '0811-5550-0163', bizEmail: 'gudang@sumbermakmur.example', ...CUST, no: 'SJ-0031', date: '2027-01-18', driver: 'Agus Setiawan', plate: 'B 9012 XYZ', po: 'PO-2027-004', sender: 'Hendra Wijaya', items: [{ name: 'Meja Kerja 120 × 60 cm', desc: 'Warna kayu natural', qty: 6, unit: 'unit' }, { name: 'Kursi Kantor Ergonomis', desc: 'Hitam, dengan sandaran kepala', qty: 6, unit: 'unit' }, { name: 'Lemari Arsip 4 Laci', desc: 'Termasuk 2 anak kunci', qty: 2, unit: 'unit' }, { name: 'Rak Dokumen Dinding', desc: '', qty: 4, unit: 'unit' }], notes: 'Mohon periksa jumlah dan kondisi barang sebelum menandatangani surat jalan ini.' },
  file: (x) => 'Surat Jalan ' + (x.no || ''),
  layout: (d, st) => {
    const x = d.data;
    d.mb = 58;
    d.foot = ['Surat Jalan ' + (x.no || ''), x.biz].filter(Boolean).join('  •  ');
    head(d, st, {
      title: 'Surat Jalan', no: x.no,
      to: { label: 'Dikirim kepada', name: x.custCo, lines: lines(x.cust && 'u.p. ' + x.cust, x.custAddr, x.custPhone) },
      metas: ([['Tanggal kirim', date(x.date)], ['Pengemudi', x.driver], ['Nomor kendaraan', x.plate], ['No. pesanan', x.po]] as [string, string][]).filter((m) => m[1]),
    });
    const it = ((x.items || []) as DocData[]).filter((i) => i.name), q = it.reduce((a, i) => a + (+i.qty || 0), 0), same = new Set(it.map((i) => i.unit)).size === 1;
    d.table({
      kind: kindOf(st),
      ...kolomAngka(d, [{ l: 'No.', w: 8 }, { l: 'Nama barang', w: 44 }, { l: 'Jumlah', w: 12, a: 'r' }, { l: 'Satuan', w: 13 }, { l: 'Keterangan', w: 25 }], it.length ? it.map((i, n) => [String(n + 1), { s: i.name, b: 700, c: d.ink }, qty(i.qty), i.unit || '', i.desc || '']) : [['', 'Belum ada barang', '', '', '']], [2], 1, kindOf(st), 9.5),
    });
    d.y += 8;
    d.need(20);
    d.text(`Jumlah: ${it.length} jenis barang${same && it.length ? `, total ${qty(q)} ${it[0].unit || ''}` : ''}`, d.m, d.y + 11, { z: 9.5, b: 700, c: d.ink });
    d.y += 26;
    if (d.cfg.show.notes && x.notes) {
      heading(d, 'Catatan');
      d.flow(x.notes, { z: 9, lh: 13.8 });
      d.y += 12;
    }
    const w = d.iw / 3;
    const ttd = ['Pengirim', 'Pengemudi', 'Penerima'].map((l, i) => ({ x: d.m + i * w + 6, w: w - 12, pre: l, name: [x.sender, x.driver, ''][i], role: ['', '', 'Nama, tanda tangan, dan stempel'][i], gap: 62 }));
    const extra = Math.max(...ttd.map((o) => signExtra(d, o).extra));
    d.need(126 + extra);
    d.y += 6;
    const y = d.y;
    ttd.forEach((o) => sign(d, { ...o, y }));
    d.y = y + 100 + extra;
  },
};

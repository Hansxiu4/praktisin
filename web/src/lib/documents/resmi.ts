import { heading, kop, kv, paras, placeDate, sign } from './kit';
import { letterMeta } from './penawaran';
import { PAP, f, fBiz, ph, tpl } from './shared';
import type { DocDef } from './types';

export const resmi: DocDef = {
  id: 'resmi', slug: 'surat-resmi', live: true, name: 'Surat Resmi', short: 'Surat Resmi', icon: 'file-badge', col: 'black', cat: ['administrasi', 'pendidikan'],
  keys: 'undangan rapat organisasi surat dinas pemberitahuan permohonan',
  desc: 'Susun surat resmi untuk kebutuhan organisasi dan perusahaan.',
  lead: 'Kop, nomor, isi, dan tembusan dalam susunan surat resmi.',
  rel: ['penawaran', 'sertifikat', 'lamaran'], no: '001/SK/I/2027', paper: PAP, show: {}, margin: 54,
  tpls: [tpl('formal', 'Formal', 'formal', '#111827', 'lora'), tpl('modern', 'Modern', 'modern', '#0F766E'), tpl('corporate', 'Corporate', 'corporate', '#1E3A8A', 'inter')],
  form: [
    { id: 'info', t: 'Informasi surat', i: 'file-badge', f: [f('no', 'Nomor surat', 'text', { w: 1, r: 1, max: 50 }), f('date', 'Tanggal', 'date', { w: 1, r: 1 }), f('subject', 'Perihal', 'text', { r: 1, max: 120 }), f('attach', 'Lampiran', 'text', { w: 1, more: 1, max: 40, p: ph + '1 berkas' }), f('place', 'Kota', 'text', { w: 1, max: 40 })] },
    fBiz({ t: 'Kop organisasi', n: 'Nama organisasi' }),
    { id: 'to', t: 'Tujuan surat', i: 'user-round', f: [f('to', 'Ditujukan kepada', 'text', { r: 1, max: 100 }), f('toAddr', 'Alamat tujuan', 'area', { rows: 2, max: 160 })] },
    { id: 'txt', t: 'Isi surat', i: 'pen-line', f: [f('open', 'Pembuka', 'area', { rows: 4, max: 2000 }), f('bodyText', 'Isi lanjutan', 'area', { rows: 4, max: 4000 }), f('close', 'Penutup', 'area', { rows: 3, max: 1200 })] },
    { id: 'ev', t: 'Detail acara', i: 'calendar', opt: 1, f: [f('evDate', 'Hari, tanggal', 'text', { w: 1, max: 60 }), f('evTime', 'Waktu', 'text', { w: 1, max: 40 }), f('evPlace', 'Tempat', 'text', { max: 120 }), f('evAgenda', 'Agenda', 'text', { max: 160 })] },
    { id: 'sign', t: 'Penandatangan dan tembusan', i: 'pen-line', f: [f('signer', 'Nama penandatangan', 'text', { w: 1, max: 60 }), f('role', 'Jabatan', 'text', { w: 1, max: 60 }), f('signImg', 'Gambar tanda tangan (opsional)', 'image', { sig: 1 }), f('cc', 'Tembusan', 'area', { more: 1, rows: 2, max: 300, h: 'Satu penerima per baris.' })] },
  ],
  sample: { logo: { sample: 5 }, biz: 'Yayasan Cahaya Nusantara', bizAddr: 'Jl. Pahlawan No. 21, Surabaya 60174', bizPhone: '0821-5550-0156', bizEmail: 'sekretariat@cahayanusantara.example', no: '014/YCN/I/2027', date: '2027-01-12', subject: 'Undangan Rapat Koordinasi', attach: '1 berkas', place: 'Surabaya', to: 'Bapak/Ibu Koordinator Program', toAddr: 'di tempat', open: 'Dengan hormat,\n\nSehubungan dengan persiapan program kerja semester pertama tahun 2027, kami mengundang Bapak/Ibu untuk hadir dalam rapat koordinasi yang akan dilaksanakan pada:', evDate: 'Rabu, 20 Januari 2027', evTime: '09.00 – 11.30 WIB', evPlace: 'Aula Lantai 2, Yayasan Cahaya Nusantara', evAgenda: 'Penetapan jadwal dan pembagian tugas', bodyText: 'Mohon Bapak/Ibu membawa laporan perkembangan program masing-masing dan mengonfirmasi kehadiran paling lambat tiga hari sebelum acara.', close: 'Demikian undangan ini kami sampaikan. Atas perhatian dan kehadiran Bapak/Ibu, kami ucapkan terima kasih.', signer: 'Maya Kusumawati', role: 'Sekretaris Yayasan', signImg: null, cc: '' },
  file: (x) => 'Surat Resmi ' + (x.no || ''),
  layout: (d, st) => {
    const x = d.data;
    kop(d, st);
    d.text(placeDate(x), d.W - d.m, d.y + 10, { z: 10, a: 'r' });
    letterMeta(d, [['Nomor', x.no], ['Lampiran', x.attach], ['Perihal', x.subject]], false);
    d.y += 14;
    d.flow('Yth. ' + (x.to || ''), { z: 10, lh: 15.5, b: 700, c: d.ink, w: d.iw * 0.7 });
    d.flow(x.toAddr, { z: 10, lh: 15.5, w: d.iw * 0.6 });
    d.y += 13;
    paras(d, x.open);
    const ev: [string, unknown][] = [['Hari, tanggal', x.evDate], ['Waktu', x.evTime], ['Tempat', x.evPlace], ['Agenda', x.evAgenda]];
    if (ev.some((e) => e[1])) { kv(d, ev, 84); d.y += 9; }
    paras(d, x.bodyText);
    paras(d, x.close);
    d.need(118);
    d.y = sign(d, { pre: 'Hormat kami,', pre2: x.biz, name: x.signer, role: x.role, img: x.signImg });
    if (x.cc) {
      d.y += 16;
      heading(d, 'Tembusan:', 40);
      String(x.cc).split('\n').filter((s) => s.trim()).forEach((s, i) => d.flow(`${i + 1}. ${s}`, { z: 9, lh: 13.5 }));
    }
  },
};

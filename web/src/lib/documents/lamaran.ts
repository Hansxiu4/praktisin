import { kv, lines, muat, paras, placeDate, sign, signExtra, tanggalSurat } from './kit';
import { PAP, f, tpl, SIGN_HINT } from './shared';
import type { DocDef } from './types';

export const lamaran: DocDef = {
  id: 'lamaran', slug: 'surat-lamaran-kerja', live: true, name: 'Surat Lamaran Kerja', short: 'Surat Lamaran', icon: 'briefcase', col: 'teal', cat: ['pekerjaan'],
  keys: 'lamaran kerja cover letter melamar loker',
  desc: 'Buat surat lamaran kerja dengan format yang formal dan terstruktur.',
  lead: 'Isi data diri dan posisi tujuan, lalu sesuaikan isi suratnya.',
  rel: ['cv', 'resmi', 'sertifikat'], paper: PAP, show: {}, margin: 54,
  tpls: [tpl('formal', 'Formal', 'formal', '#111827', 'lora'), tpl('minimal', 'Minimal', 'minimal', '#0F766E', 'inter')],
  form: [
    { id: 'info', t: 'Tujuan lamaran', i: 'briefcase', f: [f('pos', 'Posisi yang dilamar', 'text', { r: 1, max: 70 }), f('co', 'Nama perusahaan', 'text', { r: 1, max: 80 }), f('hr', 'Ditujukan kepada', 'text', { max: 70, p: 'Bagian Personalia' }), f('coAddr', 'Alamat perusahaan', 'area', { rows: 2, max: 160 }), f('place', 'Kota penulisan', 'text', { w: 1, max: 40 }), f('date', 'Tanggal', 'date', { w: 1, r: 1 })] },
    { id: 'me', t: 'Data diri', i: 'id-card', f: [f('name', 'Nama lengkap', 'text', { r: 1, max: 60 }), f('birth', 'Tempat, tanggal lahir', 'text', { w: 1, max: 60 }), f('edu', 'Pendidikan terakhir', 'text', { w: 1, max: 80 }), f('addr', 'Alamat', 'text', { max: 120 }), f('phone', 'Telepon', 'tel', { w: 1, max: 30 }), f('email', 'Email', 'email', { w: 1, max: 60 })] },
    { id: 'txt', t: 'Isi surat', i: 'pen-line', f: [f('open', 'Pembuka', 'area', { rows: 4, max: 1500 }), f('bodyText', 'Isi', 'area', { rows: 5, max: 3000 }), f('attach', 'Berkas yang dilampirkan', 'area', { rows: 3, max: 500, h: 'Satu berkas per baris.' }), f('close', 'Penutup', 'area', { rows: 3, max: 1000 }), f('signImg', 'Gambar tanda tangan (opsional)', 'image', { sig: 1, h: SIGN_HINT })] },
  ],
  sample: { pos: 'Staf Administrasi', co: 'PT Maju Bersama', hr: 'Manajer Sumber Daya Manusia', coAddr: 'Jl. Merdeka Raya No. 45, Jakarta Pusat 10110', place: 'Semarang', date: '2027-01-11', name: 'Nadia Putri Anggraini', birth: 'Semarang, 14 Maret 2000', edu: 'S1 Akuntansi, Universitas Contoh Nusantara', addr: 'Jl. Melati No. 9, Semarang 50132', phone: '0857-5550-0121', email: 'nadia.putri@email.example', open: 'Berdasarkan informasi lowongan yang saya terima, PT Maju Bersama sedang membuka posisi Staf Administrasi. Melalui surat ini, saya mengajukan diri untuk mengisi posisi tersebut. Berikut data diri saya.', bodyText: 'Saya memiliki pengalaman tiga tahun di bidang administrasi keuangan, terbiasa menyusun dokumen penagihan, mengelola arsip digital, dan membuat laporan kas. Saya teliti, dapat bekerja dalam tim, dan siap mempelajari sistem kerja yang baru.', attach: 'Daftar riwayat hidup\nSalinan ijazah dan transkrip nilai\nSertifikat pelatihan', close: 'Besar harapan saya untuk mendapat kesempatan wawancara agar dapat menjelaskan pengalaman saya lebih lanjut. Atas perhatian Bapak/Ibu, saya ucapkan terima kasih.', signImg: null },
  file: (x) => 'Surat Lamaran ' + (x.name || ''),
  layout: (d, st) => {
    const x = d.data;
    if (st === 'minimal') {
      d.y = d.m + muat(d, x.name, d.m, d.m + 18, d.iw, { z: 23, b: 700, c: d.ink, f: d.hf || d.font });
      d.y += muat(d, lines(x.addr, x.phone, x.email).join('  •  '), d.m, d.y + 37, d.iw, { z: 9.2, c: d.mute });
      d.rect(d.m, d.y + 50, 46, 3.2, { fill: d.accent });
      d.y += 78;
      d.y += 26 + muat(d, placeDate(x), d.m, d.y + 10, d.iw, { z: 10, tetap: true });
    } else {
      d.y = d.m + 6;
      const perihal = 'Lamaran pekerjaan sebagai ' + (x.pos || '…');
      tanggalSurat(d, 66 + d.width(d.wrap(perihal, d.iw - 68, 10)[0], 10));
      kv(d, [['Perihal', perihal], ['Lampiran', x.attach ? String(x.attach).split('\n').filter(Boolean).length + ' berkas' : '']], 56);
      d.y += 14;
    }
    d.flow('Yth. ' + (x.hr || 'Bagian Personalia'), { z: 10, lh: 15.5 });
    d.flow(x.co, { z: 10, lh: 15.5, b: 700, c: d.ink });
    d.flow(x.coAddr, { z: 10, lh: 15.5, w: d.iw * 0.6 });
    d.y += 12;
    d.flow('Dengan hormat,', { z: 10, lh: 16 });
    d.y += 8;
    paras(d, x.open);
    if (st !== 'minimal') {
      kv(d, [['Nama', x.name], ['Tempat, tanggal lahir', x.birth], ['Pendidikan', x.edu], ['Alamat', x.addr], ['Telepon', x.phone], ['Email', x.email]], 118);
      d.y += 10;
    }
    paras(d, x.bodyText);
    if (x.attach) {
      const L = String(x.attach).split('\n').filter((s) => s.trim());
      d.need(16 + 15 * Math.min(3, L.length));
      d.flow('Sebagai bahan pertimbangan, saya lampirkan:', { z: 10, lh: 16 });
      L.forEach((s, i) => {
        d.need(15);
        d.text(i + 1 + '.', d.m + 6, d.y + 10, { z: 10 });
        d.flow(s, { z: 10, lh: 15.5, x: d.m + 22, w: d.iw - 22 });
      });
      d.y += 9;
    }
    paras(d, x.close);
    const ttd = { left: st === 'minimal', pre: 'Hormat saya,', name: x.name, img: x.signImg };
    d.need(104 + signExtra(d, ttd).extra);
    d.y = sign(d, ttd);
  },
};

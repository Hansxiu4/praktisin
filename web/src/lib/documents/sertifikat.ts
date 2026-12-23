import { mix } from '@/lib/engine/color';
import { muat, placeDate, sign, signExtra, zPar } from './kit';
import { f, ph, tpl } from './shared';
import type { DocDef } from './types';

export const sertifikat: DocDef = {
  id: 'sertifikat', slug: 'sertifikat', live: true, name: 'Sertifikat', short: 'Sertifikat', icon: 'award', col: 'orange', cat: ['pendidikan', 'administrasi'],
  keys: 'piagam penghargaan pelatihan webinar seminar lomba',
  desc: 'Buat sertifikat untuk kegiatan, pelatihan, dan penghargaan.',
  lead: 'Isi nama penerima dan detail kegiatan.',
  rel: ['resmi', 'cv', 'lamaran'], paper: [['A4L', 'A4 mendatar']], show: {},
  tpls: [tpl('elegant', 'Elegant', 'elegant', '#1E3A8A', 'inter'), tpl('modern', 'Modern', 'modern', '#4F46E5'), tpl('classic', 'Classic', 'classic', '#9F1239', 'lora')],
  form: [
    { id: 'info', t: 'Isi sertifikat', i: 'award', f: [f('title', 'Judul', 'text', { w: 1, r: 1, max: 30 }), f('no', 'Nomor sertifikat', 'text', { w: 1, max: 40 }), f('name', 'Nama penerima', 'text', { r: 1, max: 60 }), f('as', 'Diberikan sebagai', 'text', { max: 60, p: ph + 'Peserta' }), f('desc', 'Keterangan kegiatan', 'area', { rows: 3, max: 300 }), f('place', 'Lokasi', 'text', { w: 1, max: 40 }), f('date', 'Tanggal', 'date', { w: 1, r: 1 })] },
    { id: 'biz', t: 'Penyelenggara', i: 'building-2', f: [f('logo', 'Logo', 'image', { h: 'PNG atau JPG, maksimal 5 MB. Diproses di perangkatmu.' }), f('biz', 'Nama penyelenggara', 'text', { r: 1, max: 80 })] },
    { id: 'sign', t: 'Penandatangan', i: 'pen-line', f: [f('s1', 'Nama penandatangan 1', 'text', { w: 1, max: 50 }), f('r1', 'Jabatan', 'text', { w: 1, max: 50 }), f('signImg', 'Tanda tangan 1 (opsional)', 'image', { sig: 1 }), f('s2', 'Nama penandatangan 2', 'text', { w: 1, max: 50 }), f('r2', 'Jabatan', 'text', { w: 1, max: 50 }), f('signImg2', 'Tanda tangan 2 (opsional)', 'image', { sig: 1 })] },
  ],
  sample: { logo: { sample: 4 }, biz: 'Komunitas Belajar Nusantara', title: 'Sertifikat', no: '021/KBN/I/2027', name: 'Bagas Adi Nugroho', as: 'Peserta Terbaik', desc: 'dalam pelatihan “Dasar Desain Grafis untuk UMKM” yang diselenggarakan selama tiga hari dengan total 24 jam pelajaran.', place: 'Yogyakarta', date: '2027-01-23', s1: 'Laras Widyaningrum', r1: 'Ketua Pelaksana', s2: 'Damar Prasetyo', r2: 'Pembina Komunitas', signImg: null, signImg2: null },
  file: (x) => 'Sertifikat ' + (x.name || ''),
  layout: (d, st) => {
    const x = d.data, W = d.W, H = d.H, pf = 'playfair';
    d.noNum = true;
    let cx = W / 2, w = W - 200, y: number;
    const tri = (x1: number, y1: number, s: number, sx: number, sy: number, fill: string) => d.tri([x1, y1, x1 + s * sx, y1, x1, y1 + s * sy], fill);
    if (st === 'elegant') {
      d.rect(0, 0, W, H, { fill: mix(d.accent, '#FFFFFF', 0.965) });
      d.rect(24, 24, W - 48, H - 48, { fill: '#FFFFFF', st: d.at, sw: 2 });
      d.rect(32, 32, W - 64, H - 64, { st: d.at, sw: 0.6 });
      for (const [a, b, sx, sy] of [[24, 24, 1, 1], [W - 24, 24, -1, 1], [24, H - 24, 1, -1], [W - 24, H - 24, -1, -1]]) {
        tri(a, b, 74, sx, sy, d.accent);
        tri(a, b, 42, sx, sy, mix(d.accent, '#FFFFFF', 0.55));
      }
      y = 66;
    } else if (st === 'modern') {
      d.rect(0, 0, 212, H, { fill: d.accent });
      d.tri([212, 0, 212, H, 300, 0], mix(d.accent, '#FFFFFF', 0.8));
      d.tri([0, H, 212, H, 0, H - 240], mix(d.accent, '#0F172A', 0.28));
      cx = 212 + (W - 212) / 2 + 22;
      w = W - 212 - 120;
      y = 58;
    } else {
      d.rect(20, 20, W - 40, H - 40, { st: d.ink, sw: 1.2 });
      d.rect(28, 28, W - 56, H - 56, { st: d.at, sw: 4 });
      d.rect(38, 38, W - 76, H - 76, { st: d.ink, sw: 0.6 });
      y = 62;
    }
    const font = st === 'modern' ? d.font : pf, lh = Math.min(d.cfg.logoSize || 44, 64);
    if (x.logo) {
      if (st === 'modern') d.logo(x.logo, 56, 56, lh + 14, { inv: !x.logo.src, plate: !!x.logo.src, mw: 100 });
      else { d.logo(x.logo, cx, y, lh, { a: 'c' }); y += lh + 4; }
    }
    y += st === 'modern' ? 8 : 16;
    muat(d, x.biz, cx, y, w, { z: 12, b: 700, a: 'c', c: d.ink });
    y += st === 'modern' ? 74 : 54;
    d.fit(st === 'classic' ? (x.title || 'Sertifikat').toUpperCase() : x.title || 'Sertifikat', cx, y, w, { z: 44, b: 700, a: 'c', c: d.at, f: font, ls: st === 'classic' ? 4 : 0 });
    y += 22;
    if (x.no) d.text('Nomor: ' + x.no, cx, y, { z: 10, a: 'c', c: d.mute });
    y += 32;
    d.text('Diberikan kepada', cx, y, { z: 11.5, a: 'c' });
    y += 42;
    d.fit(x.name || 'Nama penerima', cx, y, w, { z: 34, a: 'c', c: d.ink, f: pf, b: st === 'elegant' ? 400 : 700 });
    y += 13;
    d.ln(cx - 150, y, cx + 150, y, d.at, 0.9);
    y += 24;
    if (x.as) {
      d.text('sebagai', cx, y, { z: 10.5, a: 'c', c: d.mute });
      y += 20;
      d.fit(x.as, cx, y, w, { z: 15, b: 700, a: 'c', c: d.at });
      y += 12;
    }
    /* keterangan panjang dikecilkan agar tetap di dalam tinggi empat baris, tanpa membuang isi */
    const dw = Math.min(w, 500), dz = zPar(d, x.desc, dw, 4, { z: 11 }), cukup = d.wrap(x.desc, dw, dz).length <= 6;
    /* lebih dari batas formulir (300 karakter): empat baris pertama seperti prototipe */
    y = d.par(x.desc, cx - dw / 2, y, dw, dz === 11 || !cukup ? { z: 11, lh: 17, a: 'c', max: 4 } : { z: dz, lh: Math.min(dz * 1.45, 68 / d.wrap(x.desc, dw, dz).length), a: 'c' });
    const two = x.s2, sw = 180, ttd = [{ w: sw, name: x.s1, role: x.r1, img: x.signImg }, { w: sw, name: x.s2, role: x.r2, img: x.signImg2 }].slice(0, two ? 2 : 1);
    const extra = Math.max(...ttd.map((o) => signExtra(d, o).extra));
    /* nama dan jabatan yang terbungkus menaikkan area tanda tangan selama ada ruang di atasnya */
    const sy = Math.max(y + 8, H - 172 - extra);
    d.text(placeDate(x), cx, sy + 10, { z: 10, a: 'c' });
    /* ruang tanda tangan dirapatkan bila baris terakhir akan menyentuh bingkai bawah */
    const gap = Math.max(40, 58 - Math.max(0, sy + 92 + extra - (H - 40)));
    ttd.forEach((o, i) => sign(d, { ...o, x: i ? cx + 24 : two ? cx - sw - 24 : cx - sw / 2, y: sy + 14, gap }));
  },
};

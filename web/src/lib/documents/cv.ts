import { mix } from '@/lib/engine/color';
import type { DocData, Op } from '@/lib/engine/doc';
import { PAP, f, lines, ph, tpl } from './shared';
import type { DocDef } from './types';

const splitList = (s: unknown) => String(s || '').split(/[,\n]/).map((t) => t.trim()).filter(Boolean);

export const cv: DocDef = {
  id: 'cv', slug: 'cv', live: true, name: 'CV Profesional', short: 'CV', icon: 'id-card', col: 'navy', cat: ['pekerjaan', 'pendidikan'],
  keys: 'curriculum vitae resume daftar riwayat hidup kerja lamaran',
  desc: 'Susun CV yang rapi dan profesional untuk kebutuhan melamar pekerjaan.',
  lead: 'Tulis pengalamanmu, dan tata letaknya kami rapikan.',
  rel: ['lamaran', 'sertifikat', 'resmi'], paper: PAP,
  show: { summary: ['Profil singkat', 1], langs: ['Bahasa', 1], certs: ['Sertifikasi', 1] },
  tpls: [tpl('modern', 'Modern', 'modern', '#1E3A8A'), tpl('minimal', 'Minimal', 'minimal', '#4F46E5', 'inter'), tpl('elegant', 'Elegant', 'elegant', '#0F766E', 'inter')],
  form: [
    { id: 'info', t: 'Data diri', i: 'id-card', f: [f('photo', 'Foto (opsional)', 'image', { photo: 1, h: 'Dipotong otomatis ke rasio 3 × 4. Tampil di template Modern dan Minimal.' }), f('name', 'Nama lengkap', 'text', { r: 1, max: 60 }), f('pos', 'Posisi atau profesi', 'text', { max: 70, p: ph + 'Staf Administrasi' }), f('phone', 'Nomor telepon', 'tel', { w: 1, max: 30 }), f('email', 'Email', 'email', { w: 1, r: 1, max: 60 }), f('addr', 'Domisili', 'text', { w: 1, max: 80 }), f('link', 'Tautan portofolio', 'text', { w: 1, more: 1, max: 80, p: 'Opsional' }), f('summary', 'Profil singkat', 'area', { rows: 4, max: 700 })] },
    { id: 'jobs', t: 'Pengalaman kerja', i: 'briefcase', f: [{ k: 'jobs', t: 'list', l: 'Pengalaman', add: 'Tambah Pengalaman', sub: [f('a', 'Posisi', 'text', { max: 80 }), f('b', 'Perusahaan dan kota', 'text', { max: 90 }), f('per', 'Periode', 'text', { max: 40, p: ph + '2023 – sekarang' }), f('desc', 'Tugas dan pencapaian', 'area', { rows: 3, max: 900, p: 'Satu poin per baris' })] }] },
    { id: 'edus', t: 'Pendidikan', i: 'graduation-cap', f: [{ k: 'edus', t: 'list', l: 'Pendidikan', add: 'Tambah Pendidikan', sub: [f('a', 'Jurusan atau jenjang', 'text', { max: 80 }), f('b', 'Institusi', 'text', { max: 90 }), f('per', 'Periode', 'text', { max: 40 }), f('desc', 'Keterangan', 'area', { rows: 2, max: 400, p: 'IPK, organisasi, atau prestasi' })] }] },
    { id: 'skills', t: 'Keahlian dan bahasa', i: 'award', f: [f('skills', 'Keahlian', 'area', { rows: 2, max: 500, h: 'Pisahkan dengan koma.' }), f('langs', 'Bahasa', 'text', { max: 200, h: 'Pisahkan dengan koma.' })] },
    { id: 'certs', t: 'Sertifikasi dan pelatihan', i: 'file-badge', opt: 1, f: [{ k: 'certs', t: 'list', l: 'Sertifikasi', add: 'Tambah Sertifikasi', sub: [f('a', 'Nama sertifikasi', 'text', { max: 90 }), f('b', 'Penyelenggara', 'text', { max: 80 }), f('per', 'Tahun', 'text', { max: 20 })] }] },
  ],
  sample: { photo: null, name: 'Nadia Putri Anggraini', pos: 'Staf Administrasi dan Keuangan', phone: '0857-5550-0121', email: 'nadia.putri@email.example', addr: 'Semarang, Jawa Tengah', link: '', summary: 'Staf administrasi dengan pengalaman tiga tahun mengelola dokumen penagihan, arsip, dan laporan kas bulanan. Terbiasa bekerja teliti dengan tenggat yang ketat dan berkoordinasi lintas divisi.', jobs: [{ a: 'Staf Administrasi Keuangan', b: 'PT Cipta Logistik Utama, Semarang', per: '2024 – sekarang', desc: 'Menyusun dan mengirim invoice pelanggan setiap bulan.\nMerapikan sistem arsip digital sehingga dokumen lebih cepat ditemukan.\nMenyiapkan laporan kas mingguan untuk manajer keuangan.' }, { a: 'Admin Penjualan', b: 'CV Anugerah Tekstil, Solo', per: '2022 – 2024', desc: 'Mencatat pesanan dan menerbitkan surat jalan.\nMenjadi penghubung antara tim gudang dan pelanggan.' }], edus: [{ a: 'S1 Akuntansi', b: 'Universitas Contoh Nusantara', per: '2018 – 2022', desc: 'IPK 3,62 dari 4,00. Bendahara himpunan mahasiswa.' }], skills: 'Microsoft Excel, Pembukuan dasar, Pengarsipan digital, Penagihan, Komunikasi pelanggan', langs: 'Indonesia (ibu), Inggris (menengah)', certs: [{ a: 'Pelatihan Brevet Pajak A dan B', b: 'Lembaga Pelatihan Contoh', per: '2023' }] },
  file: (x) => 'CV ' + (x.name || ''),
  layout: (d, st) => {
    const x = d.data, s = d.cfg.show, side = st === 'modern', W = d.W, hf = d.hf || d.font, skills = splitList(x.skills), langs = splitList(x.langs);
    let X = d.m, w = d.iw;
    /* kolom samping yang tidak muat berlanjut di kolom samping halaman berikutnya */
    const samping: Op[][] = [];
    const cts = lines(x.phone, x.email, x.addr, x.link);
    if (side) {
      const sw = 188, bg = mix(d.accent, '#0F172A', 0.45), bar = () => d.rect(0, 0, sw, d.H, { fill: bg });
      bar();
      d.onPage = bar;
      d.numC = d.mute;
      X = sw + 30;
      w = W - X - 40;
      let y = 44;
      const sx = 26, siw = sw - 52, wh = '#FFFFFF', so = mix('#FFFFFF', bg, 0.2);
      if (x.photo) { d.rect(sx - 3, y - 3, 96 + 6, 128 + 6, { fill: wh, r: 4 }); d.img(x.photo, sx, y, 96, 128); y += 152; }
      const utama = d.pages, tinggi = (n: number) => 10.6 + (n - 1) * 13.4, penuh = (n: number, dari = y) => dari > d.H - 40 || dari + tinggi(n) > d.H - 8;
      const lanjut = () => { samping.push([]); d.pages = [samping[samping.length - 1]]; y = 44; };
      const sec = (t: string, L: string[], dot?: number) => {
        if (!L.length) return;
        const sw = siw - (dot ? 11 : 0);
        /* judul bagian tidak ditinggal sendirian di dasar kolom */
        if (penuh(Math.min(3, d.wrap(L[0], sw, 9.2).length), y + 26)) lanjut();
        d.text(t, sx, y + 10, { z: 11, b: 700, c: wh });
        d.ln(sx, y + 17, sx + siw, y + 17, mix(bg, '#FFFFFF', 0.35), 0.8);
        y += 26;
        for (const l of L) {
          const B = d.wrap(l, sw, 9.2);
          if (penuh(Math.min(B.length, 40))) lanjut();
          if (dot) d.circ(sx + 2.5, y + 6.5, 2, so);
          for (const s of B) {
            if (penuh(1)) lanjut();
            y = d.par(s, sx + (dot ? 11 : 0), y, sw, { z: 9.2, lh: 13.4, c: wh });
          }
          y += 4;
        }
        y += 15;
      };
      sec('Kontak', cts);
      sec('Keahlian', skills, 1);
      if (s.langs) sec('Bahasa', langs, 1);
      d.pages = utama;
      d.y = 46;
      d.par(x.name, X, d.y, w, { z: 26, b: 700, c: d.ink, lh: 31, f: hf });
      d.y += d.wrap(x.name, w, 26, 700, hf).length * 31;
      d.y = d.par(x.pos, X, d.y + 2, w, { z: 12.5, b: 700, c: d.at, lh: 17 }) + 16;
    } else if (st === 'elegant') {
      let y = d.m;
      y = d.par(x.name, X, y, w, { z: 28, c: d.ink, a: 'c', lh: 36, f: 'playfair' });
      y = d.par(x.pos, X, y + 2, w, { z: 11.5, c: d.at, a: 'c', lh: 16, b: 700 });
      y = d.par(cts.join('  •  '), X, y + 5, w, { z: 9, lh: 13.5, a: 'c', c: d.mute });
      d.ln(X, y + 9, X + w, y + 9, mix(d.accent, '#FFFFFF', 0.4), 0.8);
      d.y = y + 26;
    } else {
      let y = d.m - 2;
      const pw = x.photo ? 88 : 0;
      if (x.photo) d.img(x.photo, W - d.m - 72, y, 72, 96);
      y = d.par(x.name, X, y, w - pw, { z: 27, b: 700, c: d.ink, lh: 33, f: hf });
      y = d.par(x.pos, X, y + 1, w - pw, { z: 12, c: d.at, b: 700, lh: 17 });
      y = d.par(cts.join('  •  '), X, y + 5, w - pw, { z: 9, lh: 13.5, c: d.mute });
      d.y = Math.max(y, x.photo ? d.m + 102 : 0) + 20;
    }
    const sec = (t: string) => {
      d.need(64);
      if (st === 'minimal') { d.text(t, X, d.y + 11, { z: 11.5, b: 700, c: d.at }); d.ln(X, d.y + 18, X + w, d.y + 18); }
      else if (st === 'elegant') { d.text(t, X, d.y + 12, { z: 14, c: d.at, f: 'playfair' }); d.ln(X, d.y + 19, X + w, d.y + 19, d.line); }
      else { d.rect(X, d.y + 1, 4, 13, { fill: d.accent }); d.text(t, X + 12, d.y + 12, { z: 13, b: 700, c: d.ink }); }
      d.y += 27;
    };
    if (s.summary && x.summary) { sec('Profil'); d.flow(x.summary, { x: X, w, z: 9.6, lh: 15 }); d.y += 14; }
    const list = (t: string, L0: DocData[] | undefined, fl: number) => {
      const L = (L0 || []).filter((i) => i.a || i.b);
      if (!L.length) return;
      sec(t);
      for (const i of L) {
        const pw = d.width(d.clean(i.per || ''), 8.8) + 8;
        /* periode yang terlalu panjang untuk berdampingan dengan judul memakai barisnya sendiri di bawah judul */
        const bawah = w - pw < 90, aw = bawah ? w : w - pw;
        const per = bawah ? d.wrap(i.per, w, 8.8).length * 13 : 0;
        d.need(Math.max(46, d.wrap(i.a, aw, 10.4, 700).length * 14.5 + per + d.wrap(i.b, w, 9.6).length * 14 - 25));
        const y0 = d.y;
        d.y = d.par(i.a, X, y0, aw, { z: 10.4, b: 700, c: d.ink, lh: 14.5 });
        if (bawah) d.y = d.par(i.per, X, d.y, w, { z: 8.8, lh: 13, c: d.mute });
        else d.text(i.per, X + w, y0 + 10, { z: 8.8, a: 'r', c: d.mute });
        d.y = d.par(i.b, X, d.y, w, { z: 9.6, c: d.at, lh: 14 }) + 2;
        for (const l of String(i.desc || '').split('\n').filter((l) => l.trim())) {
          d.need(15);
          if (fl) d.circ(X + 3, d.y + 6.6, 1.4, d.mute);
          d.flow(l, { x: X + (fl ? 11 : 0), w: w - (fl ? 11 : 0), z: 9.3, lh: 14 });
        }
        d.y += 10;
      }
      d.y += 4;
    };
    list('Pengalaman kerja', x.jobs, 1);
    list('Pendidikan', x.edus, 0);
    if (!side) {
      if (skills.length) { sec('Keahlian'); d.flow(skills.join('  •  '), { x: X, w, z: 9.6, lh: 15.5 }); d.y += 14; }
      if (s.langs && langs.length) { sec('Bahasa'); d.flow(langs.join('  •  '), { x: X, w, z: 9.6, lh: 15.5 }); d.y += 14; }
    }
    if (s.certs) list('Sertifikasi dan pelatihan', x.certs, 0);
    samping.forEach((p, i) => {
      while (d.pages.length < i + 2) d.page();
      d.pages[i + 1].push(...p);
    });
  },
};

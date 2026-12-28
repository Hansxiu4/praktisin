/* Pembacaan file gambar (jenis, struktur, metadata, profil warna, baris PNG), batas, dan nama hasil. */
import { describe, expect, it } from 'vitest';
import { apng, chunk, icc, iccp, jpg, png, segmen, sudut, tiff, webpExif, type OpsiPng } from '../contoh/gambar';
import { BATAS, BATAS_KOMPRES, masalahFile, terima } from '@/lib/tools/gambar/batas';
import { MATRIKS, orientasi, ukuranTegak } from '@/lib/tools/gambar/exif';
import { lebar, ruangIcc } from '@/lib/tools/gambar/icc';
import { kenali, tolak, tolakan, type Jenis } from '@/lib/tools/gambar/jenis';
import { bacaJpg } from '@/lib/tools/gambar/jpg';
import { namaHasil, ukuranFile } from '@/lib/tools/gambar/nama';
import { adaTransparan, bacaBaris, bacaPng, bersihPng } from '@/lib/tools/gambar/png';
import { bacaGambar } from '@/lib/tools/gambar/periksa';
import { bacaWebp } from '@/lib/tools/gambar/webp';
import { TOOLS } from '@/lib/tools/registry';

const B = (s: string | number[] | Uint8Array) => new Uint8Array(typeof s === 'string' ? Buffer.from(s, 'latin1') : s);
const gabung = (L: Uint8Array[]) => Buffer.concat(L);
const warna = sudut(20, 12);
/** WebP VP8L 1 bit header saja: cukup untuk membaca ukuran. */
const vp8l = (w: number, h: number) => {
  const n = (w - 1) | (h - 1) << 14, d = [0x2f, n & 255, n >> 8 & 255, n >> 16 & 255, n >>> 24 & 255, 0];
  return Buffer.from([...B('RIFF'), 4 + 8 + d.length, 0, 0, 0, ...B('WEBPVP8L'), d.length, 0, 0, 0, ...d]);
};

describe('jenis file dari isinya', () => {
  const ftyp = (m: string) => B('\0\0\0\x18ftyp' + m + '\0\0\0\0' + (m === 'isom' ? 'mp42' : 'mif1'));
  const T: [string, Uint8Array, Jenis][] = [
    ['jpg', B(jpg({ w: 8, h: 8, warna })), 'jpg'], ['png', B(png({ w: 2, h: 2, titik: warna })), 'png'], ['webp', B(vp8l(5, 5)), 'webp'],
    ['heic', ftyp('heic'), 'heic'], ['heif mif1', ftyp('mif1'), 'heic'], ['avif', ftyp('avif'), 'avif'], ['mp4', ftyp('isom'), 'video'], ['gif', B('GIF89a...'), 'gif'],
    ['svg', B('<?xml version="1.0"?>\n<svg xmlns="x"/>'), 'svg'], ['svg BOM', B('\xef\xbb\xbf  <svg/>'), 'svg'], ['pdf', B('%PDF-1.7'), 'pdf'], ['bmp', B('BM\0\0\0\0\0\0\0\0'), 'bmp'],
    ['tiff', B([0x49, 0x49, 42, 0, 8, 0, 0, 0, 0, 0]), 'tiff'], ['dng', B([0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 0xc6, 0x12, 0, 1, 0, 0, 0, 4, 1, 4, 0, 0]), 'dng'],
    ['raw CR2', B('II*\0\x10\0\0\0CR\x02\0'), 'raw'], ['raw CR3', ftyp('crx '), 'raw'], ['raw RAF', B('FUJIFILMCCD-RAW 0201'), 'raw'], ['raw RW2', B('IIU\0\x18\0\0\0'), 'raw'], ['raw ORF', B('IIRO\x08\0\0\0'), 'raw'],
    ['raw NEF dan ARW', B([0x49, 0x49, 42, 0, 8, 0, 0, 0, 2, 0, 0x0f, 1, 2, 0, 5, 0, 0, 0, 0, 0, 0, 0, 0x4a, 1, 4, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0]), 'raw'],
    ['kosong', B(''), 'kosong'], ['teks', B('halo dunia'), 'lain'],
  ];
  for (const [n, b, j] of T) it(n, () => expect(kenali(b)).toBe(j));
  it('setiap jenis yang ditolak punya pesan dengan nama jenis dan saran, tanpa menjanjikan tool yang belum ada', () => {
    for (const [j, k] of [['heic', 'HEIC'], ['dng', 'DNG'], ['gif', 'GIF'], ['svg', 'SVG'], ['pdf', 'PDF'], ['bmp', 'BMP'], ['tiff', 'TIFF'], ['raw', 'RAW'], ['avif', 'AVIF'], ['video', 'Video'], ['kosong', '0 byte'], ['lain', 'bukan gambar']] as [Jenis, string][]) {
      expect(tolakan(j)).toContain(k);
      expect(tolakan(j)).not.toMatch(/segera|Praktisin/i);
      expect(tolak(j).pindah, j).toBe(j === 'heic' || j === 'dng' ? j : undefined);
      expect(tolakan(j).split('. ').length, j).toBeGreaterThan(1);
    }
  });
});

describe('orientasi EXIF', () => {
  it('membaca 1 sampai 8, dua urutan byte, dan mengabaikan blok rusak', () => {
    for (let o = 1; o <= 8; o++) expect(orientasi(B(tiff(o, o % 2 === 0)))).toBe(o);
    expect(orientasi(B([0x49, 0x49, 42, 0, 8, 0, 0, 0, 1, 0, 0x12, 1, 3, 0, 1, 0, 0, 0, 6, 0, 0, 0]))).toBe(6);
    for (const b of [B(''), B('MM'), B(tiff(6)).subarray(0, 14), B(tiff(9)), B('XX' + 'a'.repeat(30))]) expect(orientasi(b)).toBe(1);
  });
  it('ukuran tegak menukar sisi untuk 5 sampai 8, dan matriks memetakan kotak ke kotak', () => {
    for (let o = 1; o <= 8; o++) {
      expect(ukuranTegak(30, 20, o)).toEqual(o < 5 ? [30, 20] : [20, 30]);
      const [a, b, c, d, e, f] = MATRIKS[o], X = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => [a * x + c * y + e, b * x + d * y + f].join());
      expect(X.sort()).toEqual(['0,0', '0,1', '1,0', '1,1']);
    }
  });
});

describe('JPG', () => {
  const dasar = { w: 20, h: 12, warna };
  it('ukuran, komponen, dan orientasi: biasa, progresif, hitam putih, CMYK', () => {
    expect(bacaJpg(B(jpg(dasar)))).toMatchObject({ w: 20, h: 12, komp: 3, orient: 1, adobe: false, icc: null });
    expect(bacaJpg(B(jpg({ ...dasar, progresif: true, orient: 6 })))).toMatchObject({ w: 20, h: 12, komp: 3, orient: 6 });
    expect(bacaJpg(B(jpg({ ...dasar, komp: 1 })))).toMatchObject({ komp: 1 });
    expect(bacaJpg(B(jpg({ ...dasar, komp: 4, warna: () => [0, 0, 0, 0] })))).toMatchObject({ komp: 4, adobe: true });
  });
  it('metadata dibuang, sedangkan tabel dan data gambar tidak berubah satu byte pun', () => {
    for (const progresif of [false, true]) {
      const polos = jpg({ ...dasar, progresif }), kotor = jpg({ ...dasar, progresif, orient: 6, gps: true, komentar: 'KOMENTAR-RAHASIA', icc: icc(), ekor: [...jpg({ w: 8, h: 8, warna, gps: true })] });
      const r = bacaJpg(B(kotor)), bersih = gabung(r.bagian), teks = bersih.toString('latin1');
      expect(kotor.toString('latin1')).toContain('GPS-RAHASIA');
      expect(teks).not.toMatch(/RAHASIA|Exif|ns\.adobe|Photoshop/);
      expect(r.icc && [...r.icc]).toEqual(icc());
      expect(teks).toContain('ICC_PROFILE');
      const mulai = (b: Buffer) => b.subarray(b.indexOf(Buffer.from([0xff, 0xdb])));
      expect(mulai(bersih).equals(mulai(polos))).toBe(true);
    }
  });
  it('penanda Adobe dipertahankan; thumbnail JFIF, MPF, dan komentar di antara scan dibuang', () => {
    expect(gabung(bacaJpg(B(jpg({ ...dasar, komp: 4, warna: () => [9, 9, 9, 9] }))).bagian).toString('latin1')).toContain('Adobe');
    const b = jpg({ ...dasar, progresif: true }), sos = b.lastIndexOf(Buffer.from([0xff, 0xda]));
    const sisip = Buffer.concat([b.subarray(0, 2), Buffer.from(segmen(0xe0, [...B('JFIF\0'), 1, 1, 0, 0, 1, 0, 1, 1, 1, 7, 7, 7])), Buffer.from(segmen(0xe2, [...B('MPF\0RAHASIA')])), b.subarray(20, sos), Buffer.from(segmen(0xfe, [...B('RAHASIA')])), b.subarray(sos)]);
    expect(gabung(bacaJpg(B(sisip)).bagian).equals(b)).toBe(true);
  });
  it('terpotong, tanpa data, atau berjenis khusus ditolak dengan pesan', () => {
    const b = jpg(dasar);
    for (const n of [3, 30, 200, b.length - 2]) expect(() => bacaJpg(B(b.subarray(0, n))), String(n)).toThrow(/terpotong|rusak/);
    const ganti = (i: number, v: number) => { const c = Buffer.from(b); c[c.indexOf(Buffer.from([0xff, 0xc0])) + i] = v; return B(c); };
    expect(() => bacaJpg(ganti(1, 0xc3))).toThrow(/jarang dipakai/);
    expect(() => bacaJpg(ganti(4, 12))).toThrow(/jarang dipakai/);
    expect(() => bacaJpg(ganti(6, 0))).toThrow(/rusak/);
  });
});

describe('PNG', () => {
  const baris = (o: OpsiPng) => { const p = bacaPng(B(png(o))), L: number[][] = []; bacaBaris(p, (b) => { L.push([...b]); }); return L; };
  it('baris terbaca sama untuk setiap jenis warna, bit, dan interlace', () => {
    for (const [tipe, bits] of [[0, [1, 2, 4, 8, 16]], [2, [8, 16]], [3, [1, 2, 4, 8]], [4, [8, 16]], [6, [8, 16]]] as const)
      for (const bit of bits) {
        const k = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[tipe], maks = 2 ** bit - 1;
        const o: OpsiPng = { w: 13, h: 11, tipe, bit, titik: (x, y) => Array.from({ length: k }, (_, i) => (x * 37 + y * 101 + i * 59) * 211 & maks), awal: tipe === 3 ? [chunk('PLTE', Array(3 * (maks + 1)).fill(9))] : [] };
        const polos = baris(o);
        expect(polos).toHaveLength(11);
        expect(polos[0]).toHaveLength(Math.ceil(13 * k * bit / 8));
        expect(baris({ ...o, interlace: true }), `${tipe}/${bit}`).toEqual(polos);
        if (bit === 8) expect(polos[3].slice(k * 5, k * 6)).toEqual(o.titik(5, 3));
      }
  });
  it('transparan hanya bila benar-benar ada titik yang tembus', () => {
    const ada = (o: OpsiPng) => adaTransparan(bacaPng(B(png(o))));
    const D = { w: 9, h: 9 };
    expect(ada({ ...D, titik: warna })).toBe(false);
    for (const interlace of [false, true]) {
      expect(ada({ ...D, interlace, tipe: 6, titik: () => [1, 2, 3, 255] })).toBe(false);
      expect(ada({ ...D, interlace, tipe: 6, titik: (x, y) => [1, 2, 3, x + y === 16 ? 254 : 255] })).toBe(true);
      expect(ada({ ...D, interlace, tipe: 4, bit: 16, titik: (x, y) => [1, x + y === 16 ? 65534 : 65535] })).toBe(true);
    }
    const palet = [chunk('PLTE', [1, 1, 1, 2, 2, 2]), chunk('tRNS', [255, 0])];
    expect(ada({ ...D, tipe: 3, bit: 1, awal: palet, titik: () => [0] })).toBe(false);
    expect(ada({ ...D, tipe: 3, bit: 1, awal: palet, titik: (x) => [x === 8 ? 1 : 0] })).toBe(true);
    expect(ada({ ...D, awal: [chunk('tRNS', [0, 5, 0, 6, 0, 7])], titik: (x) => (x === 8 ? [5, 6, 7] : [5, 6, 8]) })).toBe(true);
    expect(ada({ ...D, awal: [chunk('tRNS', [0, 5, 0, 6, 0, 7])], titik: () => [5, 6, 8] })).toBe(false);
  });
  it('APNG menjadi gambar pertama saja; teks, EXIF, dan waktu dibuang; warna dipertahankan', () => {
    const p = bacaPng(B(apng(6, 4, warna)));
    expect(p.animasi).toBe(true);
    const diam = bacaPng(B(gabung(bersihPng(p))));
    expect(diam.animasi).toBe(false);
    const L: number[][] = [];
    bacaBaris(diam, (b) => { L.push([...b]); });
    expect(L[0].slice(0, 3)).toEqual(warna(0, 0));
    const q = bacaPng(B(png({ w: 4, h: 4, titik: warna, awal: [iccp(icc()), chunk('eXIf', tiff(6)), chunk('tEXt', B('Author\0RAHASIA'))] })));
    expect(q.orient).toBe(6);
    expect(q.icc && [...q.icc]).toEqual(icc());
    const s = gabung(bersihPng(q)).toString('latin1');
    expect(s).toContain('iCCP');
    expect(s).not.toMatch(/eXIf|tEXt|RAHASIA/);
  });
  it('terpotong, CRC salah, dan data kurang ditolak', () => {
    const b = png({ w: 30, h: 30, titik: warna });
    for (const n of [9, 40, b.length - 12, b.length - 30]) expect(() => bacaPng(B(b.subarray(0, n))), String(n)).toThrow(/terpotong|rusak/);
    const c = Buffer.from(b);
    c[c.indexOf('IDAT') + 8] ^= 1;
    expect(() => bacaPng(B(c))).toThrow(/rusak/);
    const kurang = png({ w: 30, h: 10, titik: warna }), kepala = b.subarray(8, 33);
    const tipu = bacaPng(B(Buffer.concat([kurang.subarray(0, 8), kepala, kurang.subarray(33)])));
    expect(() => bacaBaris(tipu, () => {})).toThrow(/terpotong|rusak/);
  });
});

describe('WebP', () => {
  it('ukuran dan orientasi; EXIF dibuang dan penandanya dimatikan', () => {
    expect(bacaWebp(B(vp8l(300, 200)))).toMatchObject({ w: 300, h: 200, orient: 1, animasi: false });
    const r = bacaWebp(B(webpExif(vp8l(300, 200), 300, 200, 6)));
    expect(r).toMatchObject({ w: 300, h: 200, orient: 6 });
    const b = gabung(r.bagian);
    expect(b.toString('latin1')).not.toContain('EXIF');
    expect(b[20] & 0x0c).toBe(0);
    expect(b.readUInt32LE(4)).toBe(b.length - 8);
    expect(() => bacaWebp(B(vp8l(300, 200).subarray(0, 24)))).toThrow(/terpotong/);
  });
});

describe('profil warna', () => {
  it('P3 dikenali lebar, sRGB tidak; profil rusak diabaikan', () => {
    expect(lebar(B(icc(true)))).toBe(true);
    expect(lebar(B(icc(false)))).toBe(false);
    expect(ruangIcc(B(icc()))).toBe('RGB');
    expect(ruangIcc(B('bukan profil'))).toBeNull();
    expect(lebar(B('bukan profil'))).toBe(false);
  });
});

describe('pemeriksaan gambar', () => {
  it('ukuran sudah tegak, dan 50 MP dihitung dari header', () => {
    expect(bacaGambar(B(jpg({ w: 20, h: 12, warna, orient: 8 })))).toMatchObject({ jenis: 'jpg', w: 12, h: 20 });
    const besar = (w: number, h: number) => { const b = jpg({ w: 8, h: 8, warna }), i = b.indexOf(Buffer.from([0xff, 0xc0])); b.writeUInt16BE(h, i + 5); b.writeUInt16BE(w, i + 7); return B(b); };
    expect(bacaGambar(besar(10000, 5000))).toMatchObject({ w: 10000, h: 5000 });
    expect(() => bacaGambar(besar(10000, 5001))).toThrow(/50 MP/);
    expect(() => bacaGambar(B(''))).toThrow(/0 byte/);
  });
  it('batas file: per file, jumlah, dan total', () => {
    expect(BATAS).toMatchObject({ file: 20, perFile: 25 * 1024 ** 2, total: 100 * 1024 ** 2, piksel: 50e6 });
    expect(masalahFile(25 * 1024 ** 2)).toBe('');
    expect(masalahFile(25 * 1024 ** 2 + 1)).toMatch(/25 MB/);
    const F = (n: number, size = 1) => Array.from({ length: n }, (_, i) => ({ name: `f${i}`, size }));
    expect(terima([], F(20))).toMatchObject({ masuk: { length: 20 }, pesan: '' });
    const r = terima(F(19), F(3));
    expect(r.masuk).toHaveLength(1);
    expect(r.pesan).toMatch(/20 file.*f1.*f2/);
    const t = terima(F(4, 24 * 1024 ** 2), [{ name: 'besar', size: 5 * 1024 ** 2 }, { name: 'kecil', size: 1024 }]);
    expect(t.masuk.map((f) => f.name)).toEqual(['kecil']);
    expect(t.pesan).toMatch(/100 MB.*besar/);
  });
  it('batas di registry sama dengan yang dipakai tool', () => {
    const L = TOOLS.filter((t) => t.accept && (t.group !== 'pdf' || t.id === 'gambarpdf') && t.id !== 'dngjpg' && t.group !== 'video' && t.group !== 'file' && t.group !== 'massal'); // punya batas sendiri (massal.test.ts, gabung.test.ts, atur.test.ts, dng.test.ts, video.test.ts, dan zip.test.ts)
    expect(L.map((t) => t.id)).toEqual(['gambarpdf', 'kompres', 'pasfoto', 'heicjpg', 'pngjpg', 'jpgpng', 'ubahukuran']);
    for (const t of L) {
      const B = t.id === 'kompres' ? BATAS_KOMPRES : t.id === 'pasfoto' ? { ...BATAS, file: 1, total: BATAS.perFile } : BATAS; // pas foto: satu foto
      expect(t.accept).toMatchObject({ maxFiles: B.file, maxFileBytes: B.perFile, maxTotalBytes: B.total });
    }
  });
});

describe('nama hasil', () => {
  it('ekstensi baru, nama kembar bernomor, karakter terlarang dan nama khusus Windows diamankan', () => {
    const s = new Set<string>();
    expect(['foto.PNG', 'foto.png', 'FOTO.png', 'laporan.v2.png', 'tanpa', '.png', 'a/b:c?.png', 'con.png', 'titik...png', '\u202egnp.png'].map((n) => namaHasil(n, 'jpg', s)))
      .toEqual(['foto.jpg', 'foto (2).jpg', 'FOTO (3).jpg', 'laporan.v2.jpg', 'tanpa.jpg', 'gambar.jpg', 'a-b-c-.jpg', '_con.jpg', 'titik.jpg', 'gnp.jpg']);
  });
  it('nama panjang dipotong tanpa membelah emoji', () => {
    const n = namaHasil('👨‍👩‍👧'.repeat(200) + '.png', 'jpg', new Set());
    expect(n.endsWith('👧.jpg')).toBe(true);
    expect(n.length).toBeLessThan(130);
    expect(namaHasil('liburan 🏖️.png', 'jpg', new Set())).toBe('liburan 🏖️.jpg');
  });
  it('ukuran file mudah dibaca', () => expect([0, 500, 2048, 3.5 * 1048576].map(ukuranFile)).toEqual(['0 KB', '1 KB', '2 KB', '3,5 MB']));
});

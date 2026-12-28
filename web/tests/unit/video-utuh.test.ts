/* Keutuhan wadah video: kotak MP4/MOV dan elemen WebM yang melewati akhir file berarti penyalinannya belum selesai. */
import { describe, expect, it } from 'vitest';
import { pastikanLengkap } from '@/lib/tools/video/utuh';
import { TERPOTONG } from '@/lib/tools/gambar/jenis';

const u32 = (n: number) => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };
const kotak = (t: string, isi: Buffer = Buffer.alloc(0), ukuran?: number) => Buffer.concat([u32(ukuran ?? isi.length + 8), Buffer.from(t, 'latin1'), isi]);
const ftyp = kotak('ftyp', Buffer.from('isom\0\0\0\0isom')), moov = kotak('moov', kotak('mvhd', Buffer.alloc(100))), mdat = kotak('mdat', Buffer.alloc(5000, 7)), moof = kotak('moof', Buffer.alloc(80));
/** moov berfragmen yang menyebut panjang seluruhnya, detik */
const moovFragmen = (detik: number) => { const mvhd = Buffer.alloc(100); mvhd.writeUInt32BE(1000, 12); return kotak('moov', Buffer.concat([kotak('mvhd', mvhd), kotak('mvex', kotak('mehd', Buffer.concat([u32(0), u32(detik * 1000)])))])); };
const besar = Buffer.concat([u32(1), Buffer.from('mdat'), u32(0), u32(5016), Buffer.alloc(5000)]);
const sidx = (...ukuran: number[]) => kotak('sidx', Buffer.concat([u32(0), u32(1), u32(1000), u32(0), u32(0), Buffer.from([0, 0, 0, ukuran.length]), ...ukuran.map((n) => Buffer.concat([u32(n), u32(1000), u32(0)]))]));
const nilai = (...L: Buffer[]) => { const b = Buffer.concat(L); return pastikanLengkap(new Blob([b])).then((r) => r, (e: Error) => e.message); };

describe('MP4 dan MOV', () => {
  it('utuh diterima: moov di depan, di belakang, berfragmen, ukuran 64 bit, sampai akhir file, dan buntut asing', async () => {
    for (const [n, L] of Object.entries({
      depan: [ftyp, moov, mdat], belakang: [ftyp, mdat, moov], fragmen: [ftyp, moov, moof, mdat, moof, mdat], 'tanpa ftyp': [kotak('wide'), mdat, moov], '64 bit': [ftyp, moov, besar], 'sampai akhir': [ftyp, moov, kotak('mdat', Buffer.alloc(900), 0)],
      nol: [ftyp, moov, mdat, Buffer.alloc(3)], 'nol panjang': [ftyp, moov, mdat, Buffer.alloc(64)], 'buntut kamera': [ftyp, mdat, moov, Buffer.from('SEFH\x6b\0\0\0\x02\0\0\0\0\0\x01\x0aSEFT', 'latin1')], sidx: [ftyp, moov, sidx(moof.length + mdat.length), moof, mdat],
    })) expect(await nilai(...L), n).not.toBe(TERPOTONG);
  });
  it('terpotong ditolak di setiap titik yang memotong kotak', async () => {
    for (const [n, L] of Object.entries({ depan: [ftyp, moov, mdat], belakang: [ftyp, mdat, moov], '64 bit': [ftyp, moov, besar], fragmen: [ftyp, moov, moof, mdat, moof, mdat] })) {
      const b = Buffer.concat(L);
      for (const p of [0.2, 0.5, 0.95]) expect(await nilai(b.subarray(0, Math.floor(b.length * p))), `${n} ${p}`).toBe(TERPOTONG);
      expect(await nilai(b.subarray(0, b.length - 1)), `${n} kurang 1 byte`).toBe(TERPOTONG);
    }
    expect(await nilai(ftyp, moov, moof, mdat, Buffer.from([0, 0, 1])), 'kepala kotak terpotong').toBe(TERPOTONG);
    expect(await nilai(ftyp, moov, sidx(moof.length + mdat.length, 6000), moof, mdat), 'daftar isi menunjuk fragmen yang tidak ada').toBe(TERPOTONG);
    expect(await nilai(ftyp, mdat), 'tanpa moov').toBe(TERPOTONG);
  });
  it('panjang menurut mehd diteruskan untuk dibandingkan', async () => {
    expect(await nilai(ftyp, moovFragmen(12), moof, mdat)).toEqual({ detik: 12 });
    expect(await nilai(ftyp, moov, mdat)).toEqual({ detik: 0 });
  });
});

const LUAS = Buffer.from('01ffffffffffffff', 'hex');
const el = (id: string, isi: Buffer, luas = false) => Buffer.concat([Buffer.from(id, 'hex'), luas ? LUAS : Buffer.concat([Buffer.from([0x10]), u32(isi.length).subarray(1)]), isi]);
const blok = (n: number) => Array.from({ length: n }, () => el('a3', Buffer.alloc(400, 5)));
const ebml = el('1a45dfa3', Buffer.from('webm'));

describe('WebM', () => {
  const info = el('1549a966', Buffer.alloc(20)), klaster = (luas = false) => el('1f43b675', Buffer.concat([el('e7', Buffer.from([0])), ...blok(10)]), luas);
  const jenis = { berukuran: Buffer.concat([ebml, el('18538067', Buffer.concat([info, klaster(), klaster()]))]), 'siaran, klaster berukuran': Buffer.concat([ebml, el('18538067', Buffer.concat([info, klaster(), klaster()]), true)]), 'siaran penuh': Buffer.concat([ebml, el('18538067', Buffer.concat([info, klaster(true), klaster(true)]), true)]) };
  for (const [n, b] of Object.entries(jenis)) it(`${n}: utuh diterima, terpotong ditolak`, async () => {
    expect(await nilai(b)).toEqual({ detik: 0 });
    for (const p of [0.2, 0.5, 0.95]) expect(await nilai(b.subarray(0, Math.floor(b.length * p))), String(p)).toBe(TERPOTONG);
    expect(await nilai(b.subarray(0, b.length - 1))).toBe(TERPOTONG);
  });
});

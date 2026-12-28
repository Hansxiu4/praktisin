/* Buat dan buka ZIP: nama berbahaya, bom, sandi, format lain, dan file rusak. */
import { unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { BATAS_BUKA_ZIP, BATAS_ZIP } from '@/lib/tools/gambar/batas';
import { bahaya, bersihJalur } from '@/lib/tools/zip/nama';
import { ambilZip, buatZip, bukaZip, jenisZip } from '@/lib/tools/zip/zip';
import { TOOLS } from '@/lib/tools/registry';
import { zip } from '../contoh/zip';

const blob = (b: Buffer) => new Blob([new Uint8Array(b)]);
const teks = async (b: Blob) => Buffer.from(await b.arrayBuffer()).toString();

describe('nama di dalam ZIP', () => {
  it('tidak pernah menunjuk ke luar folder', () => {
    for (const [a, b] of [
      ['../../etc/passwd', 'etc/passwd'], ['/etc/passwd', 'etc/passwd'], ['C:\\Windows\\a.dll', 'Windows/a.dll'], ['a/./b/../c.txt', 'a/b/c.txt'], ['..\\..\\x', 'x'],
      ['....//x', 'x'], ['a\u202Efdp.exe', 'afdp.exe'], ['a\0b.txt', 'ab.txt'], ['a:b?.txt', 'a-b-.txt'], ['..', 'tanpa-nama'], ['foto/liburan.jpg', 'foto/liburan.jpg'], ['.gitignore', '.gitignore'],
    ]) expect(bersihJalur(a), a).toBe(b);
  });
  it('program, makro, dan program yang menyamar ditandai', () => {
    expect(bahaya('a/pasang.EXE')).toMatch(/^Program \(\.exe\)/);
    expect(bahaya('undangan.pdf.apk')).toMatch(/Menyamar sebagai PDF/);
    expect(bahaya('rekap.xlsm')).toMatch(/makro/);
    for (const n of ['a.pdf', 'exe', 'foto.jpg', 'a.exe/baca.txt', 'v1.2.zip', 'lagu.m4a']) expect(bahaya(n), n).toBe('');
  });
});

describe('membuka ZIP', () => {
  it('membaca isi, folder, nama asing, dan data di depan arsip', async () => {
    const b = zip([{ nama: 'folder/' }, { nama: 'folder/é ä.txt', isi: 'satu' }, { nama: Buffer.from([0x82, 0x2e, 0x74]), isi: 'dua', tanda: 0, cara: 0 }, { nama: '../../jahat.txt', isi: '' }], Buffer.from('MZ pembuka'));
    // pembuka di depan membuatnya bukan "PK", jadi hanya arsipnya yang diuji di sini
    expect(() => jenisZip(new Uint8Array(b))).toThrow(/bukan ZIP/);
    const f = blob(b.subarray(10)), L = await bukaZip(f);
    expect(L.map((x) => [x.nama, x.ukuran, x.berubah])).toEqual([['folder/é ä.txt', 4, false], ['é.t', 3, false], ['jahat.txt', 0, true]]);
    expect(await Promise.all(L.map(async (x) => teks(await ambilZip(f, x))))).toEqual(['satu', 'dua', '']);
  });
  it('bom ZIP ditolak: rasio besar, ukuran bohong, dan data yang dipakai berulang', async () => {
    const nol = Buffer.alloc(60 * 1024 ** 2);
    await expect(bukaZip(blob(zip([{ nama: 'a', isi: nol }])))).rejects.toThrow(/bom ZIP/);
    const bohong = blob(zip([{ nama: 'a.txt', isi: nol, ukuran: 10 }])), [x] = await bukaZip(bohong);
    await expect(ambilZip(bohong, x)).rejects.toThrow(/bom ZIP/);
    await expect(bukaZip(blob(zip([{ nama: 'a', isi: 'x'.repeat(500) }, { nama: 'b', isi: 'x'.repeat(500), numpang: 0 }])))).rejects.toThrow(/bom ZIP/);
    await expect(bukaZip(blob(zip([{ nama: 'a', isi: 'x', ukuran: 3 * 1024 ** 3 }])))).rejects.toThrow(/bom ZIP|2 GB/);
  });
  it('bersandi, RAR, 7z, TAR, ZIP64, cara kompresi lain, dan kosong dijelaskan', async () => {
    await expect(bukaZip(blob(zip([{ nama: 'a', isi: 'x', tanda: 1 }])))).rejects.toThrow(/memakai sandi/);
    await expect(bukaZip(blob(zip([{ nama: 'a', isi: 'x', cara: 12 }])))).rejects.toThrow(/cara kompresi/);
    await expect(bukaZip(blob(zip([{ nama: 'a', isi: 'x', ukuran: 0xffffffff }])))).rejects.toThrow(/ZIP64/);
    await expect(bukaZip(blob(zip([])))).rejects.toThrow(/tidak berisi file/);
    await expect(bukaZip(blob(zip([{ nama: 'a/' }])))).rejects.toThrow(/folder kosong/);
    const u = (s: string) => new Uint8Array(Buffer.from(s, 'latin1'));
    expect(() => jenisZip(u('Rar!\x1a\x07'))).toThrow(/file RAR/);
    expect(() => jenisZip(u('7z\xbc\xaf\x27\x1c'))).toThrow(/file 7z/);
    expect(() => jenisZip(u('\x1f\x8b\x08'))).toThrow(/TAR atau GZ/);
    expect(() => jenisZip(u(''))).toThrow(/kosong/);
    expect(() => jenisZip(u('%PDF-1.7'))).toThrow(/bukan ZIP/);
  });
  it('terpotong di 20%, 50%, dan 95%, serta isi yang berubah satu byte, ditolak', async () => {
    const isi = Buffer.from(Array.from({ length: 5000 }, (_, i) => (i * 7919) % 251)), b = zip([{ nama: 'a.bin', isi, cara: 0 }, { nama: 'b.bin', isi }]);
    for (const p of [0.2, 0.5, 0.95]) await expect(bukaZip(blob(b.subarray(0, Math.floor(b.length * p)))), String(p)).rejects.toThrow(/rusak atau terpotong/);
    b[300] ^= 1;
    const f = blob(b), L = await bukaZip(f);
    await expect(ambilZip(f, L[0])).rejects.toThrow(/tidak cocok/);
    expect((await ambilZip(f, L[1])).size).toBe(5000);
  });
});

describe('membuat ZIP', () => {
  const f = (name: string, isi: string | Buffer) => ({ name, file: blob(Buffer.from(isi)) });
  it('isi sama persis, nama kembar diberi nomor, dan yang sudah padat tidak dikompres lagi', async () => {
    const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(9000)]), r = await buatZip([f('a.txt', 'halo '.repeat(900)), f('A.txt', 'lain'), f('../b.jpg', jpg), f('kosong', '')]);
    const z = unzipSync(new Uint8Array(await r.blob.arrayBuffer()));
    expect(Object.keys(z)).toEqual(['a.txt', 'A (2).txt', 'b.jpg', 'kosong']);
    expect(Buffer.from(z['a.txt']).toString()).toBe('halo '.repeat(900));
    expect(Buffer.from(z['b.jpg']).equals(jpg)).toBe(true);
    const L = await bukaZip(r.blob);
    expect(L.map((x) => x.kecil === x.ukuran)).toEqual([false, false, true, false]);
    expect(r).toMatchObject({ jumlah: 4, asal: 4500 + 4 + 9004 });
    for (const x of L) expect((await ambilZip(r.blob, x)).size).toBe(x.ukuran);
  });
  it('file yang hilang disebut namanya', async () => {
    const hilang = { slice: () => ({ arrayBuffer: () => Promise.reject(new Error('NotFound')) }), size: 5 } as unknown as Blob;
    await expect(buatZip([{ name: 'raib.pdf', file: hilang }])).rejects.toThrow(/raib\.pdf tidak bisa dibaca/);
  });
});

it('batas ZIP sama di registry', () => {
  const t = TOOLS.find((x) => x.id === 'zip')!;
  expect(t.accept).toMatchObject({ maxFiles: BATAS_ZIP.file, maxFileBytes: BATAS_ZIP.perFile, maxTotalBytes: BATAS_ZIP.total });
  expect(BATAS_BUKA_ZIP.file).toBe(1);
});

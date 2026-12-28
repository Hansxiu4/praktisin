/* ZIP contoh yang dirakit byte demi byte, supaya isinya bisa dibuat salah dengan sengaja. */
import { deflateRawSync, crc32 } from 'node:zlib';

export interface IsiZip {
  nama: string | Buffer; isi?: Buffer | string;
  /** ukuran yang tercatat, bila sengaja berbohong */
  ukuran?: number; crc?: number;
  /** tanda umum (bit 0: bersandi) dan cara kompresi */
  tanda?: number; cara?: number;
  /** pakai data milik entri ke-n, seperti bom ZIP yang rapat */
  numpang?: number;
}
const u16 = (n: number) => { const b = Buffer.alloc(2); b.writeUInt16LE(n); return b; };
const u32 = (n: number) => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; };
export const zip = (L: IsiZip[], depan = Buffer.alloc(0)): Buffer => {
  const lokal: Buffer[] = [], pusat: Buffer[] = [], letak: number[] = [];
  let p = 0;
  for (const x of L) {
    const isi = Buffer.from(x.isi ?? ''), cara = x.cara ?? 8, padat = cara === 8 ? deflateRawSync(isi, { level: 9 }) : isi, nama = Buffer.isBuffer(x.nama) ? x.nama : Buffer.from(x.nama);
    const umum = Buffer.concat([u16(20), u16(x.tanda ?? 0x800), u16(cara), u16(0), u16(0x5c21), u32(x.crc ?? crc32(isi)), u32(padat.length), u32(x.ukuran ?? isi.length), u16(nama.length), u16(0)]);
    letak.push(x.numpang === undefined ? p : letak[x.numpang]);
    if (x.numpang === undefined) { const b = Buffer.concat([Buffer.from('PK\x03\x04'), umum, nama, padat]); lokal.push(b); p += b.length; }
    pusat.push(Buffer.concat([Buffer.from('PK\x01\x02'), u16(20), umum, u16(0), u16(0), u16(0), u32(0), u32(letak[letak.length - 1]), nama]));
  }
  const c = Buffer.concat(pusat);
  return Buffer.concat([depan, ...lokal, c, Buffer.from('PK\x05\x06'), u16(0), u16(0), u16(L.length), u16(L.length), u32(c.length), u32(p), u16(0)]);
};

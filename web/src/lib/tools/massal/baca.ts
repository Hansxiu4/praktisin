/* Membaca daftar nama di Worker: teks tempelan, CSV, dan Excel (.xlsx). Yang meragukan ditolak dengan penjelasan, bukan ditebak. */
import { date } from '@/lib/engine/format';
import { GalatFile, kenali, latin, type Byte } from '../gambar/jenis';
import { ukuranFile } from '../gambar/nama';
import { ambilZip, bukaZip } from '../zip/zip';
import { adaJudul, MAKS_BARIS, type InfoTabel, type Tabel } from './tabel';

const MB = 1024 ** 2, MAKS_ISI = 50 * MB, MAKS_KOLOM = 200, MAKS_SEL = 2e6;
const BUKAN = 'File ini bukan CSV atau Excel (.xlsx). Simpan daftarnya sebagai salah satu dari keduanya, atau tempel langsung.';

const susunTabel = (B: string[][], lebih: number[] = []): Tabel => {
  const ada = B.map((b, i) => ({ b: b.map((s) => s.trim()), i })).filter((x) => x.b.some(Boolean));
  if (!ada.length) throw new GalatFile('Tidak ada isinya. Periksa apakah daftarnya sudah tersimpan.');
  const lebar = Math.max(...ada.map((x) => x.b.length)), pakai = Array.from({ length: lebar }, (_, k) => k).filter((k) => ada.some((x) => x.b[k]));
  const sel = ada.map((x) => pakai.map((k) => x.b[k] ?? '')), judul = sel.length > 1 && adaJudul(sel[0]), n = sel.length - (judul ? 1 : 0);
  if (n > MAKS_BARIS) throw new GalatFile(`Ada ${n.toLocaleString('id-ID')} baris, sedangkan batasnya ${MAKS_BARIS}. Bagi menjadi beberapa daftar.`);
  return { sel, no: ada.map((x) => x.i + 1), judul, lebih: ada.flatMap((x, k) => (lebih.includes(x.i) ? [k] : [])) };
};

/** Tempelan: satu nama per baris, atau kolom dari Excel dan Google Sheets (dipisah tab). Koma tidak memisahkan: "Budi, S.Pd." satu nama. */
export const bacaTempel = async (teks: string): Promise<InfoTabel> => {
  const { default: Papa } = await import('papaparse'), t = teks.replace(/\r\n?/g, '\n'), awal = t.trimStart().split('\n', 1)[0];
  // CSV yang ditempel utuh dikenali dari baris judulnya
  for (const p of [';', ',']) if (!awal.includes('\t') && awal.includes(p) && adaJudul(awal.split(p).map((s) => s.replace(/^"|"$/g, '')))) return bacaCsv(teks);
  const r = Papa.parse<string[]>(t, { delimiter: '\t' });
  return { ...susunTabel(r.errors.some((e) => e.type === 'Quotes') ? t.split('\n').map((b) => b.split('\t')) : r.data), catatan: [] };
};

export const bacaTeks = (b: Uint8Array): string => {
  const kode = b[0] === 0xff && b[1] === 0xfe ? 'utf-16le' : b[0] === 0xfe && b[1] === 0xff ? 'utf-16be' : '';
  let t: string;
  try {
    t = new TextDecoder(kode || 'utf-8', { fatal: true }).decode(b);
  } catch {
    if (kode) throw new GalatFile('File ini rusak atau terpotong. Simpan ulang daftarnya sebagai CSV UTF-8.');
    t = new TextDecoder('windows-1252').decode(b); // CSV dari Excel lama di Windows
  }
  if (/[\0-\x08\x0e-\x1f]/.test(t)) throw new GalatFile(BUKAN);
  return t;
};

const GELAR = /^\s*(S|M|Dr|A|Ph|Sp|Drs|Ir|H|Hj|Ns|Apt)\s?\.?\s?[A-Z][A-Za-z.]*\.?/;
export const bacaCsv = async (teks: string): Promise<InfoTabel> => {
  const { default: Papa } = await import('papaparse');
  const isi = teks.replace(/^\ufeff/, '').replace(/^sep=.\r?\n/i, '');
  const urai = (p: string) => {
    const r = Papa.parse<string[]>(isi, { delimiter: p }), kutip = r.errors.find((e) => e.type === 'Quotes');
    return { B: r.data, kutip };
  };
  let pilih = urai('\x1f'), nilai = 0, k = 1;
  for (const p of [';', '\t', ',', '|']) {
    const r = urai(p), ada = r.B.filter((b) => b.some((s) => s.trim())), n = ada[0]?.length ?? 0;
    if (n < 2) continue;
    const pas = ada.filter((b) => b.length === n).length / ada.length;
    // tanpa judul, "Budi Santoso, S.Pd." adalah satu nama bergelar, bukan dua kolom
    if (p === ',' && !adaJudul(ada[0]) && ada.filter((b) => b.length > 1 && b.slice(1).every((s) => GELAR.test(s))).length >= ada.filter((b) => b.length > 1).length / 2) continue;
    if (pas > nilai) { nilai = pas; pilih = r; k = n; }
  }
  if (pilih.kutip) throw new GalatFile(`Tanda kutip di sekitar baris ${(pilih.kutip.row ?? 0) + 1} tidak lengkap, jadi isinya bisa tertukar. Perbaiki baris itu, atau simpan sebagai .xlsx.`);
  return { ...susunTabel(pilih.B, pilih.B.flatMap((b, i) => (k > 1 && b.slice(k).some((s) => s.trim()) ? [i] : []))), catatan: [] };
};

const sel = (v: unknown): string => {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return Number.isNaN(+v) ? '' : date(v.toISOString().slice(0, 10));
  if (typeof v === 'number') return Number.isInteger(v) ? BigInt(v).toString() : String(v).replace('.', ',');
  return String(v);
};
const huruf = (s: string) => [...s].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);

const bacaXlsx = async (f: Blob): Promise<InfoTabel> => {
  const L = await bukaZip(f).catch((e: Error) => { throw e instanceof GalatFile ? new GalatFile(e.message.replace(/ZIP ini rusak/, 'File Excel ini rusak').replace(/ZIP/g, 'file')) : e; });
  if (!L.some((x) => x.nama === 'xl/workbook.xml')) throw new GalatFile(L.some((x) => x.nama === 'content.xml') ? 'Ini file OpenDocument (.ods). Simpan sebagai .xlsx atau CSV, lalu pilih lagi.' : L.some((x) => /\.iwa$/.test(x.nama)) ? 'Ini file Apple Numbers. Ekspor sebagai Excel (.xlsx) atau CSV, lalu pilih lagi.' : BUKAN);
  const total = L.reduce((s, x) => s + x.ukuran, 0);
  if (total > MAKS_ISI) throw new GalatFile(`Isi file Excel ini ${ukuranFile(total)} setelah dibuka, melebihi batas 50 MB. Salin kolom yang diperlukan ke file baru.`);
  // disusun ulang tanpa gambar dan makro, dengan ukuran yang sudah terbukti, sebelum diserahkan ke pembacanya
  const isi: Record<string, Uint8Array> = {};
  for (const x of L) {
    if (!/\.(xml|rels)$/i.test(x.nama)) continue;
    const b = new Uint8Array(await (await ambilZip(f, x)).arrayBuffer());
    isi[x.nama] = b;
    if (!/^xl\/worksheets\/[^/]+\.xml$/i.test(x.nama)) continue;
    let baris = 0, kolom = 0;
    for (const m of new TextDecoder().decode(b).matchAll(/<(?:\w+:)?c\b[^>]*?\sr="([A-Z]{1,4})(\d{1,8})"/g)) { baris = Math.max(baris, +m[2]); kolom = Math.max(kolom, huruf(m[1])); }
    if (kolom > MAKS_KOLOM || baris * kolom > MAKS_SEL) throw new GalatFile(`Lembar kerjanya terlalu luas (sampai baris ${baris.toLocaleString('id-ID')} dan kolom ke-${kolom.toLocaleString('id-ID')}). Salin daftar namanya ke file baru.`);
  }
  const [{ zipSync }, { default: baca }] = await Promise.all([import('fflate'), import('read-excel-file/universal-single-thread')]);
  const S = await baca(zipSync(isi, { level: 0 }).slice().buffer).catch(() => { throw new GalatFile('File Excel ini rusak atau memakai bentuk yang tidak dikenal. Buka di Excel, simpan ulang sebagai .xlsx, atau pakai CSV.'); });
  const ada = S.map((s) => ({ nama: s.sheet, B: s.data.map((b) => b.map(sel)) })).filter((s) => s.B.some((b) => b.some((x) => x.trim())));
  if (!ada.length) throw new GalatFile('File Excel ini tidak ada isinya.');
  return { ...susunTabel(ada[0].B), catatan: ada.length > 1 ? [`Yang dibaca hanya lembar pertama yang berisi: ${ada[0].nama}. Ada ${ada.length - 1} lembar lain.`] : [] };
};

export const bacaTabel = async (f: Blob): Promise<InfoTabel> => {
  const b = new Uint8Array(await f.arrayBuffer().catch(() => { throw new GalatFile('File tidak bisa dibaca. Mungkin sudah dipindah atau dihapus; pilih ulang.'); })) as Byte;
  if (!b.length) throw new GalatFile('File ini kosong (0 byte). Simpan ulang daftarnya.');
  const a = latin(b, 0, 8);
  if (a.startsWith('PK')) return bacaXlsx(f);
  if (a.startsWith('\xd0\xcf\x11\xe0')) throw new GalatFile('Ini file Excel lama (.xls) atau Excel yang diberi sandi. Buka di Excel, simpan sebagai .xlsx tanpa sandi, lalu pilih lagi.');
  if (a.startsWith('%PDF') || a.startsWith('{\\rtf') || ['jpg', 'png', 'webp', 'heic', 'dng'].includes(kenali(b))) throw new GalatFile(BUKAN);
  const t = bacaTeks(b);
  if (/^\s*<(!doctype|html|table|\?xml|meta)/i.test(t)) throw new GalatFile('Isi file ini halaman web atau XML yang diberi nama Excel. Buka di Excel, simpan sebagai .xlsx, lalu pilih lagi.');
  return bacaCsv(t);
};

/* Teks tidak boleh bertumpuk, keluar dari kertas, atau menimpa tanda tangan pada isian apa pun yang diterima formulir (T-05). */
import { describe, expect, it } from 'vitest';
import { DOCS } from '@/lib/documents/registry';
import { fresh, layout } from '@/lib/documents/state';
import type { TextOp } from '@/lib/engine/doc';
import { FONT_KEYS } from '@/lib/engine/fonts';
import type { DocDef, DocState } from '@/lib/documents/types';
import { ISIAN, isi, periksa, type Hasil, type Isian } from './luapan';
import { loadPrototype } from './prototype';

const P = loadPrototype();
/* fit() prototipe tetap menggambar walau teksnya sudah lebih lebar dari kolomnya di 7 pt: catat agar hasil seperti itu
   tidak dianggap "sudah muat". */
let gagalFit = 0, identik = 0;
const fitAsli = P.Doc.prototype.fit;
P.Doc.prototype.fit = function (t: unknown, x: number, y: number, w: number, o: { z: number; b?: number; f?: string; ls?: number }) {
  const z = fitAsli.call(this, t, x, y, w, o), f = o.f || this.font, b = o.b || 400;
  if (this.width(this.clean(t, f, b), z, b, f, o.ls || 0) > w + 1) gagalFit++;
  return z;
};
const json = (d: Hasil) => JSON.parse(JSON.stringify({ W: d.W, H: d.H, pages: d.pages }));

/** Semua kombinasi kertas, font, dan mata uang untuk satu template; ukuran logo bawaan dan terbesar (72). */
const kasus = (D: DocDef, tpl: string, j: Isian): [string, DocState][] =>
  D.paper.flatMap(([paper]) => [null, null, ...FONT_KEYS].flatMap((font, i) =>
    (D.form.some((c) => c.f.some((f) => f.k === 'cur')) ? ['IDR', 'USD'] : ['IDR']).map((cur): [string, DocState] => {
      const s = isi(D, j, cur);
      return [`${paper}/${font || 'bawaan'}/${cur}${i ? '' : '/logo 72'}`, { ...s, tpl, paper, font, logoSize: i ? 44 : 72 }];
    })));

/** Periksa hasil baru, dan pastikan isian yang sudah muat di prototipe tetap identik. */
const bandingkan = (D: DocDef, s: DocState, nama: string, E: string[]) => {
  gagalFit = 0;
  const lama: Hasil = P.layout(D.id, s), muat = !gagalFit && !periksa(D, s, lama, lama).length, baru = layout(D.id, s);
  E.push(...periksa(D, s, baru, lama).map((m) => `[${nama}] ${m.jenis}: ${m.ket}`));
  if (muat) {
    identik++;
    expect(json(baru), nama).toEqual(json(lama));
  }
};

for (const D of DOCS)
  for (const t of D.tpls)
    describe(`luapan ${D.id} / ${t.id}`, () => {
      for (const j of ISIAN)
        it(j, () => {
          const E: string[] = [];
          for (const [nama, s] of kasus(D, t.id, j)) bandingkan(D, s, nama, E);
          expect(E.slice(0, 12), `${E.length} masalah`).toEqual([]);
        });
    });

/* Batas "muat" dan "tidak muat" ada di tengah-tengah: panjang antara harus sama rapinya. */
describe('luapan panjang bertahap', () => {
  for (const D of DOCS)
    it(`${D.id}: semua kolom 15% sampai 90% dari maksimum, dan satu kolom panjang di antara data contoh`, () => {
      const E: string[] = [], F = D.form.flatMap((c) => c.f).filter((f) => ['text', 'area', 'tel', 'email'].includes(f.t));
      const potong = (v: unknown, p: number) => (typeof v === 'string' ? v.slice(0, Math.max(3, Math.round(v.length * p))).trim() : v);
      identik = 0;
      for (const t of D.tpls)
        for (const [paper] of D.paper) {
          for (const j of ['realistis', 'maks berspasi', 'maks tanpa spasi'] as Isian[]) {
            const penuh = isi(D, j);
            for (const p of [0.15, 0.3, 0.45, 0.6, 0.75, 0.9]) {
              const s: DocState = { ...penuh, tpl: t.id, paper, data: { ...penuh.data } };
              for (const f of F) s.data[f.k] = potong(s.data[f.k], p);
              bandingkan(D, s, `${t.id}/${paper}/${j} ${p * 100}%`, E);
            }
          }
          for (const f of F)
            for (const j of ['realistis', 'maks berspasi', 'maks tanpa spasi'] as Isian[]) {
              const s: DocState = { ...fresh(D.id), tpl: t.id, paper };
              s.data = { ...s.data, [f.k]: isi(D, j).data[f.k] };
              bandingkan(D, s, `${t.id}/${paper}/${f.k} ${j}`, E);
            }
        }
      expect(E.slice(0, 12), `${E.length} masalah`).toEqual([]);
      /* perbandingan identik benar-benar terjadi, bukan terlewati semua */
      expect(identik).toBeGreaterThan(20);
    });
});

/* Laporan pengguna yang memicu perbaikan ini. */
describe('luapan: contoh yang dilaporkan', () => {
  const susun = (id: string, tpl: string, data: Record<string, unknown>) => {
    const D = DOCS.find((d) => d.id === id)!, s = fresh(id);
    s.tpl = tpl;
    Object.assign(s.data, data);
    const d = layout(id, s);
    expect(periksa(D, s, d).filter((m) => m.jenis !== 'hilang')).toEqual([]);
    return d.pages.flat().filter((o): o is TextOp => o.t === 't');
  };
  const y = (T: TextOp[], awal: string) => T.find((o) => o.s.startsWith(awal))!.y;

  it('lamaran Formal: tempat-tanggal pindah ke barisnya sendiri hanya bila tidak muat di samping Perihal', () => {
    for (const [place, pos] of [['Kabupaten Sigi', 'Staf Pengembangan Sistem Informasi'], ['Palu', 'Staf Pengembangan Sistem Informasi dan Teknologi']]) {
      const T = susun('lamaran', 'formal', { place, pos });
      expect(y(T, 'Perihal')).toBeGreaterThan(y(T, place + ', '));
    }
    const T = susun('lamaran', 'formal', { place: 'Palu', pos: 'Kasir' });
    expect(y(T, 'Perihal')).toBe(y(T, 'Palu, '));
  });

  it('lamaran Minimal: alamat, telepon, dan email yang panjang dibungkus', () => {
    const addr = 'Jl. Profesor Mohammad Yamin No. 128, Kelurahan Birobuli Utara, Kecamatan Palu Selatan, Kota Palu, Sulawesi Tengah 94231';
    const T = susun('lamaran', 'minimal', { addr });
    expect(T.map((o) => o.s).join(' ')).toContain('nadia.putri@email.example');
    expect(y(T, 'Semarang, 11 Januari')).toBeGreaterThan(y(T, 'Jl. Profesor') + 20);
  });

  it('surat resmi, tiga template: nama daerah terpanjang tidak menimpa nomor surat', () => {
    for (const t of DOCS.find((d) => d.id === 'resmi')!.tpls) {
      const T = susun('resmi', t.id, { place: 'Kabupaten Kepulauan Siau Tagulandang Biaro', no: '0147/SK-DIR/YCN-KEPULAUAN/XII/2027/REV-02' });
      expect(y(T, 'Nomor')).toBeGreaterThan(y(T, 'Kabupaten Kepulauan'));
    }
  });

  it('kuitansi: tempat-tanggal panjang dibungkus dengan tanggal tetap utuh', () => {
    for (const t of DOCS.find((d) => d.id === 'kuitansi')!.tpls) {
      const T = susun('kuitansi', t.id, { place: 'Kabupaten Kepulauan Siau Tagulandang Biaro' });
      expect(T.some((o) => o.s === '20 Januari 2027')).toBe(true);
    }
  });
});

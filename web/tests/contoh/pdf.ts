/* PDF contoh buatan sendiri untuk uji Gabung PDF, ditulis objek demi objek agar tidak bergantung pada pustaka yang diuji.
   Tanpa data orang sungguhan. */

/** Objek stream dengan panjang yang benar. */
export const aliran = (isi: string, kamus = '') => `<<${kamus}/Length ${isi.length}>>\nstream\n${isi}\nendstream`;

/** Susun PDF dari daftar objek; objek pertama adalah katalog. */
export const rakit = (obj: string[], trailer = ''): Buffer => {
  let s = '%PDF-1.7\n%\xe2\xe3\xcf\xd3\n';
  const letak = obj.map((o, i) => { const p = s.length; s += `${i + 1} 0 obj\n${o}\nendobj\n`; return p; }), x = s.length;
  s += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${letak.map((p) => String(p).padStart(10, '0') + ' 00000 n \n').join('')}`;
  return Buffer.from(`${s}trailer\n<</Size ${obj.length + 1}/Root 1 0 R${trailer}>>\nstartxref\n${x}\n%%EOF\n`, 'latin1');
};

export interface Hal {
  /** teks besar di halaman, sekaligus penanda urutan */
  teks: string;
  kotak?: number[]; crop?: number[]; putar?: number;
  /** isi tambahan aliran halaman */
  isi?: string;
  /** isi /Annots, mis. "20 0 R 21 0 R" */
  anot?: string;
  /** tambahan pada kamus halaman dan sumber dayanya */
  lain?: string; sumber?: string;
}
export interface OpsiContoh {
  katalog?: string;
  /** objek tambahan; yang pertama bernomor `nomorLain(jumlah halaman)` */
  lain?: string[];
  trailer?: string;
}
/** Nomor objek: katalog 1, pohon 2, font 3, lalu halaman ke-i (mulai 0) di 4 + 2i dan isinya di 5 + 2i. */
export const nomorHal = (i: number) => 4 + 2 * i;
export const nomorLain = (n: number) => 4 + 2 * n;

/** Kotak berwarna di tiap sudut membuat arah dan potongan halaman terlihat saat digambar. */
const sudut = (k: number[]) => {
  const [a, b, c, d] = k, w = (c - a) / 5, h = (d - b) / 5;
  return `1 0 0 rg ${a} ${b} ${w} ${h} re f 0 .6 0 rg ${c - w} ${b} ${w} ${h} re f 0 0 1 rg ${a} ${d - h} ${w} ${h} re f 0 g`;
};
export const pdf = (hal: Hal[], o: OpsiContoh = {}): Buffer => rakit([
  `<</Type/Catalog/Pages 2 0 R${o.katalog ?? ''}>>`,
  // kotak dan font diwariskan dari pohon halaman, seperti banyak PDF sungguhan
  `<</Type/Pages/Count ${hal.length}/Kids[${hal.map((_, i) => nomorHal(i) + ' 0 R').join(' ')}]/MediaBox[0 0 300 400]>>`,
  '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>',
  ...hal.flatMap((h, i) => {
    const k = h.kotak ?? [0, 0, 300, 400];
    return [
      `<</Type/Page/Parent 2 0 R/Contents ${nomorHal(i) + 1} 0 R/Resources<</Font<</F1 3 0 R>>${h.sumber ?? ''}>>${h.kotak ? `/MediaBox[${k.join(' ')}]` : ''}${h.crop ? `/CropBox[${h.crop.join(' ')}]` : ''}${h.putar ? `/Rotate ${h.putar}` : ''}${h.anot ? `/Annots[${h.anot}]` : ''}${h.lain ?? ''}>>`,
      aliran(`${sudut(k)} BT /F1 24 Tf ${(k[0] + k[2]) / 2 - 60} ${(k[1] + k[3]) / 2} Td (${h.teks}) Tj ET ${h.isi ?? ''}`),
    ];
  }),
  ...(o.lain ?? []),
], o.trailer);

/** PDF berisi n halaman bertuliskan `${nama} 1`, `${nama} 2`, dan seterusnya. */
export const polos = (nama: string, n = 1): Buffer => pdf(Array.from({ length: n }, (_, i) => ({ teks: `${nama} ${i + 1}` })));

/** Formulir terisi: kolom teks, kotak centang, dan kolom kosong. `rusak` menghilangkan tampilan kolom teksnya. */
export const formulir = (o: { tanpaTampilan?: boolean; perluTampilan?: boolean; basi?: boolean; ttd?: boolean; xfa?: 'dinamis' } = {}): Buffer => {
  const L = nomorLain(1), r = (i: number) => `${L + i} 0 R`;
  const teks = o.basi ? '/Tx BMC EMC' : '/Tx BMC q BT /F1 14 Tf 4 8 Td (ISIAN-TETAP) Tj ET Q EMC';
  return pdf([{ teks: 'Formulir', anot: `${r(0)} ${r(1)} ${r(2)}${o.ttd ? ' ' + r(7) : ''}` }], {
    katalog: `/AcroForm<</Fields[${o.xfa ? '' : `${r(0)} ${r(1)} ${r(2)}${o.ttd ? ' ' + r(7) : ''}`}]/DR<</Font<</F1 3 0 R>>>>/DA(/F1 14 Tf 0 g)${o.perluTampilan ? '/NeedAppearances true' : ''}${o.xfa ? '/XFA(<xdp/>)' : ''}${o.ttd ? '/SigFlags 3' : ''}>>`,
    lain: [
      `<</Type/Annot/Subtype/Widget/FT/Tx/T(nama)/V(ISIAN-TETAP)/F 4/Rect[40 300 240 330]/P 4 0 R${o.tanpaTampilan ? '' : `/AP<</N ${r(3)}>>`}/AA<</K<</S/JavaScript/JS(app.alert\\("SKRIP-JAHAT"\\))>>>>>>`,
      `<</Type/Annot/Subtype/Widget/FT/Btn/T(setuju)/V/Ya/AS/Ya/F 4/Rect[40 260 60 280]/P 4 0 R/AP<</N<</Ya ${r(4)}/Off ${r(5)}>>>>>>`,
      `<</Type/Annot/Subtype/Widget/FT/Tx/T(kosong)/F 4/Rect[40 100 240 130]/P 4 0 R/AP<</N ${r(6)}>>>>`,
      // tanpa /Resources: fontnya dari /DR formulir
      aliran(`.9 .9 1 rg 0 0 200 30 re f 0 g ${teks}`, '/Type/XObject/Subtype/Form/BBox[0 0 200 30]'),
      aliran('1 0 1 rg 0 0 10 10 re f', '/Type/XObject/Subtype/Form/BBox[0 0 10 10]/Resources<<>>'),
      aliran('', '/Type/XObject/Subtype/Form/BBox[0 0 10 10]/Resources<<>>'),
      aliran('.8 g 0 0 200 30 re f', '/Type/XObject/Subtype/Form/BBox[0 0 200 30]/Resources<<>>'),
      ...(o.ttd ? [
        `<</Type/Annot/Subtype/Widget/FT/Sig/T(ttd)/V ${r(8)}/F 132/Rect[150 20 280 60]/P 4 0 R/AP<</N ${r(9)}>>>>`,
        '<</Type/Sig/Filter/Adobe.PPKLite/SubFilter/adbe.pkcs7.detached/ByteRange[0 1 2 3]/Contents<00>>>',
        aliran('0 .5 .5 rg 0 0 130 40 re f', '/Type/XObject/Subtype/Form/BBox[0 0 130 40]/Resources<<>>'),
      ] : []),
    ],
  });
};

/** Dua lapisan: yang tampil bergambar kotak hijau, yang disembunyikan bergambar kotak merah penuh. */
export const berlapis = (dasarMati = false): Buffer => {
  const L = nomorLain(1), a = `${L} 0 R`, b = `${L + 1} 0 R`;
  return pdf([{ teks: 'Lapis', isi: '/OC /A BDC 0 1 0 rg 100 100 40 40 re f EMC /OC /B BDC 1 0 0 rg 0 0 300 400 re f EMC', sumber: `/Properties<</A ${a}/B ${b}>>` }], {
    katalog: `/OCProperties<</OCGs[${a} ${b}]/D<</Order[${a} ${b}]${dasarMati ? `/BaseState/OFF/ON[${a}]` : `/OFF[${b}]`}>>>>`,
    lain: ['<</Type/OCG/Name(Tampil)>>', '<</Type/OCG/Name(Sembunyi)>>'],
  });
};

/** Tiga halaman dengan tautan: web, ke halaman 3 (langsung dan lewat nama), JavaScript, dan membuka program. */
export const bertaut = (): Buffer => {
  const L = nomorLain(3), r = (i: number) => `${L + i} 0 R`, link = (x: string, y: number) => `<</Type/Annot/Subtype/Link/Border[0 0 0]/P 4 0 R/Rect[20 ${y} 120 ${y + 20}]${x}>>`;
  return pdf([{ teks: 'Taut 1', anot: Array.from({ length: 7 }, (_, i) => r(i)).join(' '), lain: '/AA<</O<</S/JavaScript/JS(app.alert\\("SKRIP-JAHAT"\\))>>>>' }, { teks: 'Taut 2' }, { teks: 'Taut 3' }], {
    katalog: `/OpenAction<</S/JavaScript/JS(app.alert\\("SKRIP-JAHAT"\\))>>/Names<</Dests<</Names[(bab3)[8 0 R/XYZ 0 400 0]]>>/JavaScript<</Names[(a)<</S/JavaScript/JS(app.alert\\("SKRIP-JAHAT"\\))>>]>>>>`,
    lain: [
      link('/A<</S/URI/URI(https://contoh.test/a)/Next<</S/JavaScript/JS(app.alert\\("SKRIP-JAHAT"\\))>>>>', 40), link('/Dest[8 0 R/Fit]', 70), link('/A<</S/GoTo/D(bab3)>>', 100),
      link('/A<</S/JavaScript/JS(app.alert\\("SKRIP-JAHAT"\\))>>', 130), link('/A<</S/Launch/F(kalkulator.exe)>>', 160), link('/A<</S/URI/URI(javascript:SKRIP-JAHAT)>>', 190),
      '<</Type/Annot/Subtype/Highlight/P 4 0 R/Rect[180 300 260 330]/QuadPoints[180 330 260 330 180 300 260 300]/C[1 1 0]/Contents(catatan)/AP<</N ' + r(7) + '>>>>',
      aliran('1 1 0 rg 0 0 80 30 re f', '/Type/XObject/Subtype/Form/BBox[0 0 80 30]/Resources<<>>'),
    ],
  });
};

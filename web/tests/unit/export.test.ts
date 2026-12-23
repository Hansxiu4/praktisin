import { readFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { fresh, layout } from '@/lib/documents/state';
import { DOCS as ALL_DOCS } from '@/lib/documents/registry';
import { crc32, jpegInfo, MAX_PIXELS, pixelSize, pngChunks, pngDpi, pngSize, setJpegDpi, setPngDpi } from '@/lib/export/bytes';
import { DRAFT_MAX_BYTES, DraftError, exportDraft, importDraft, portableState, readDraftFile } from '@/lib/export/draft';
import { fontFaceCss, standaloneSvg } from '@/lib/export/raster';

const png = (w: number, h: number) => {
  const chunk = (t: string, d: Buffer) => {
    const l = Buffer.alloc(4); l.writeUInt32BE(d.length);
    const td = Buffer.concat([Buffer.from(t), d]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc32(td));
    return Buffer.concat([l, td, c]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return new Uint8Array(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.alloc((w * 3 + 1) * h))), chunk('IEND', Buffer.alloc(0))]));
};

describe('ukuran piksel dari ukuran kertas', () => {
  it('A4 pada 150 dan 300 dpi', () => {
    expect(pixelSize(595.28, 841.89, 150)).toEqual({ w: 1240, h: 1754, dpi: 150, reduced: false });
    expect(pixelSize(595.28, 841.89, 300)).toEqual({ w: 2480, h: 3508, dpi: 300, reduced: false });
  });
  it('struk 80 mm memakai tinggi aktual dokumen', () => {
    const s = fresh('nota');
    const d = layout('nota', { ...s, paper: '80' });
    expect(d.H).toBeLessThan(4000);
    const p = pixelSize(d.W, d.H, 300);
    expect(p.w).toBe(Math.round((226.77 / 72) * 300));
    expect(p.h).toBe(Math.round((d.H / 72) * 300));
  });
  it('resolusi diturunkan otomatis bila melebihi batas luas canvas', () => {
    const p = pixelSize(600, 4000, 300);
    expect(p.w * p.h).toBeLessThanOrEqual(MAX_PIXELS);
    expect(p.reduced).toBe(true);
    expect(p.dpi).toBeLessThan(300);
    expect(pixelSize(1000, 1000, 600, 1_000_000).w * pixelSize(1000, 1000, 600, 1_000_000).h).toBeLessThanOrEqual(1_000_000);
  });
});

describe('metadata dpi', () => {
  it('PNG: pHYs disisipkan setelah IHDR dengan CRC benar', () => {
    const b = setPngDpi(png(4, 3), 150);
    const ch = pngChunks(b);
    expect(ch.map((c) => c[0])).toEqual(['IHDR', 'pHYs', 'IDAT', 'IEND']);
    const [, o, n] = ch[1];
    const crc = Buffer.from(b.subarray(o + n - 4, o + n)).readUInt32BE();
    expect(crc).toBe(crc32(b.subarray(o + 4, o + n - 4)));
    expect(pngDpi(b)).toBe(150);
    expect(pngSize(b)).toEqual({ w: 4, h: 3 });
    // mengganti, bukan menggandakan
    const b2 = setPngDpi(b, 300);
    expect(pngChunks(b2).filter((c) => c[0] === 'pHYs')).toHaveLength(1);
    expect(pngDpi(b2)).toBe(300);
  });
  it('JPG: kerapatan JFIF ditulis dalam dpi', () => {
    const jfif = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0,
      0xff, 0xc0, 0, 17, 8, 0, 20, 0, 30, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1, 0xff, 0xd9]);
    const a = jpegInfo(setJpegDpi(jfif, 150))!;
    expect(a).toEqual({ w: 30, h: 20, comps: 3, dpi: 150 });
    const bare = new Uint8Array([0xff, 0xd8, ...jfif.subarray(20)]);
    expect(jpegInfo(setJpegDpi(bare, 300))!.dpi).toBe(300);
  });
});

describe('SVG mandiri untuk rasterisasi', () => {
  it('menyisipkan font dokumen sebagai data URI dan ukuran piksel', async () => {
    const d = layout('invoice', fresh('invoice'));
    const css = await fontFaceCss(d, async (f, w) => Buffer.from(`${f}-${w}`).toString('base64'));
    expect(css).toContain('font-family:doc-jakarta');
    expect(css).toContain('data:font/ttf;base64,');
    const svg = standaloneSvg(d, 0, 1240, 1754, css);
    expect(svg.startsWith('<svg width="1240" height="1754" ')).toBe(true);
    expect(svg).toContain('<style>@font-face');
    expect(svg).toContain('font-family="doc-jakarta"');
  });
  it('membawa aturan teks yang sama dengan pratinjau (.page text di globals.css)', () => {
    const rule = readFileSync('src/app/globals.css', 'utf8').match(/^\.page (text\{[^}]+\})/m)![1];
    expect(rule).toContain('text-rendering:geometricPrecision');
    expect(standaloneSvg(layout('invoice', fresh('invoice')), 0, 1240, 1754, '')).toContain(`${rule}</style>`);
  });
});

describe('ekspor dan impor draf', () => {
  const img = 'data:image/png;base64,iVBORw0KGgo=';
  it('ekspor lalu impor menghasilkan keadaan identik untuk semua dokumen', () => {
    for (const D of ALL_DOCS) {
      const s = { ...fresh(D.id), accent: '#9F1239', font: 'lora', logoSize: 60, paper: D.paper[D.paper.length - 1][0], dirty: true, saved: false };
      if ('logo' in s.data) s.data = { ...s.data, logo: { src: img, w: 40, h: 20 } };
      const back = importDraft(D.id, exportDraft(D.id, s));
      expect(back).toEqual(portableState(s));
      expect(exportDraft(D.id, back, new Date(0))).toBe(exportDraft(D.id, s, new Date(0)));
    }
  });
  const msg = (f: () => unknown) => { try { f(); } catch (e) { expect(e).toBeInstanceOf(DraftError); return (e as Error).message; } throw new Error('tidak ditolak'); };
  const ok = JSON.parse(exportDraft('invoice', fresh('invoice')));
  it('menolak file rusak, bukan draf, versi tak dikenal, dan dokumen lain dengan pesan jelas', () => {
    expect(msg(() => importDraft('invoice', '{rusak'))).toBe('File rusak atau bukan draf Praktisin.');
    expect(msg(() => importDraft('invoice', JSON.stringify({ a: 1 })))).toBe('File ini bukan draf Praktisin.');
    expect(msg(() => importDraft('invoice', JSON.stringify({ ...ok, version: 2 })))).toMatch(/Versi draf \(2\) tidak dikenali/);
    expect(msg(() => importDraft('invoice', exportDraft('kuitansi', fresh('kuitansi'))))).toBe('File ini berisi draf Kuitansi, bukan Invoice. Buka editor Kuitansi untuk mengimpornya.');
    expect(msg(() => importDraft('invoice', JSON.stringify({ ...ok, doc: 'xyz' })))).toBe('Jenis dokumen di file ini tidak dikenali.');
    expect(msg(() => importDraft('invoice', JSON.stringify({ ...ok, state: { ...ok.state, tpl: 'tidak-ada' } })))).toMatch(/Isi draf rusak/);
    expect(msg(() => importDraft('invoice', JSON.stringify({ ...ok, state: { ...ok.state, data: 5 } })))).toMatch(/Isi draf rusak/);
    expect(msg(() => importDraft('invoice', JSON.stringify({ ...ok, state: { ...ok.state, data: { ...ok.state.data, logo: { src: 'javascript:alert(1)', w: 1, h: 1 } } } })))).toMatch(/Isi draf rusak/);
  });
  it('menolak file lebih dari 15 MB', async () => {
    const big = { size: DRAFT_MAX_BYTES + 1, text: async () => '' } as unknown as File;
    await expect(readDraftFile('invoice', big)).rejects.toThrow('Ukuran file melebihi 15 MB.');
  });
});

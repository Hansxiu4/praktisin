/* Font turunan Lora dan Playfair Display (OFL, Reserved Font Name): hanya namanya yang boleh berubah.
   Berkas web dan prototipe harus sama, glyph/metrik identik dengan subset asal, dan PDF memakai nama baru. */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DOCS } from '@/lib/documents/registry';
import { fresh, layout } from '@/lib/documents/state';
import { exportDraft, importDraft } from '@/lib/export/draft';
import { FONT_KEYS, fontLabel, pdfFontName, type FontKey } from '@/lib/engine/fonts';
import { renderPdfBuffer } from '@/lib/engine/pdf';
import { loadPrototype } from './prototype';

const DIR = path.resolve(import.meta.dirname, '../../public/fonts/doc');
const ttf = (f: string, w: number) => fs.readFileSync(path.join(DIR, `${f}-${w}.ttf`));
const fontLoader = async (f: string, w: number) => ttf(f, w).toString('base64');

/** Tabel TTF: tag -> isi. */
const tables = (b: Buffer) => {
  const n = b.readUInt16BE(4), out = new Map<string, Buffer>();
  for (let i = 0; i < n; i++) {
    const r = 12 + 16 * i;
    out.set(b.toString('latin1', r, r + 4), b.subarray(b.readUInt32BE(r + 8), b.readUInt32BE(r + 8) + b.readUInt32BE(r + 12)));
  }
  return out;
};
/** Record tabel name Windows (platform 3) sebagai nameID -> teks. */
const names = (b: Buffer) => {
  const t = tables(b).get('name')!, cnt = t.readUInt16BE(2), so = t.readUInt16BE(4), out: Record<number, string> = {};
  for (let i = 0; i < cnt; i++) {
    const r = 6 + 12 * i;
    if (t.readUInt16BE(r) !== 3) continue;
    const s = t.subarray(so + t.readUInt16BE(r + 10), so + t.readUInt16BE(r + 10) + t.readUInt16BE(r + 8));
    out[t.readUInt16BE(r + 6)] = Buffer.from(s).swap16().toString('utf16le');
  }
  return out;
};
/** Hash semua tabel kecuali name, dengan checksumAdjustment head dinolkan: berubah hanya bila tampilan bisa berubah. */
const shapeHash = (b: Buffer) => {
  const h = createHash('sha256');
  for (const [tag, d] of tables(b)) {
    if (tag === 'name') continue;
    const x = Buffer.from(d);
    if (tag === 'head') x.fill(0, 8, 12);
    h.update(tag).update(x);
  }
  return h.digest('hex');
};

/* Hash subset asli Lora 3.008 dan Playfair Display 1.203 sebelum penggantian nama. */
const ORIGINAL: Record<string, string> = {
  'lora-400': '3043b46632ead933a19bfe5013840a7250bb0b6a0675b27376abaabe19469ca0',
  'lora-700': 'a16f8123d50f5bee173bf48cedf69d3386f85c143afcd76e18ad0aedaf4e0d5e',
  'playfair-400': '149b972f88e1f0ced89a132054b472755f89207cfa7bceb259becc09dbc5ae6c',
  'playfair-700': '5357017438510c740d00e15fb928a8a9d90b6b0b8c449cf9b2fd9226830e5456',
};
const RENAMED = [['lora', 'Praktisin Serif', 'PraktisinSerif', 'Lora'], ['playfair', 'Praktisin Display', 'PraktisinDisplay', 'Playfair']] as const;

describe('font turunan Praktisin Serif dan Praktisin Display', () => {
  for (const [key, fam, ps, old] of RENAMED)
    for (const w of [400, 700])
      it(`${key}-${w}: nama baru, hak cipta dan lisensi OFL tetap, glyph identik dengan asal`, () => {
        const b = ttf(key, w), n = names(b), style = w === 700 ? 'Bold' : 'Regular';
        expect(n[1]).toBe(fam);
        expect(n[4]).toBe(`${fam} ${style}`);
        expect(n[6]).toBe(`${ps}-${style}`);
        expect(n[3]).toMatch(new RegExp(`;${ps}-${style}$`));
        // Reserved Font Name hanya boleh muncul di pemberitahuan hak cipta (wajib dipertahankan).
        for (const [id, s] of Object.entries(n)) if (id !== '0') expect(s, `nameID ${id}`).not.toContain(old);
        expect(n[0]).toMatch(new RegExp(`^Copyright 20\\d\\d The ${old}.* Project Authors .*Reserved Font Name "${old}`));
        expect(n[13]).toContain('SIL Open Font License, Version 1.1');
        expect(n[14]).toMatch(/scripts\.sil\.org\/OFL/);
        expect(shapeHash(b)).toBe(ORIGINAL[`${key}-${w}`]);
      });

  it('label yang dilihat pengguna memakai nama baru', () => {
    expect(fontLabel('lora')).toBe('Praktisin Serif');
    expect(fontLabel('playfair')).toBe('Praktisin Display');
  });

  it('prototipe menyematkan berkas font yang sama dengan label yang sama', () => {
    const P = loadPrototype();
    for (const f of FONT_KEYS) {
      expect(P.fonts[f].label, f).toBe(fontLabel(f as FontKey));
      for (const w of [400, 700]) expect(P.fonts[f][w].b, `${f}-${w}`).toBe(ttf(f, w).toString('base64'));
    }
  });

  it('PDF memakai nama font baru; Jakarta Sans dan Inter tidak berubah', async () => {
    const seen = new Set<string>();
    for (const D of DOCS)
      for (const font of FONT_KEYS) {
        const pdf = Buffer.from(await renderPdfBuffer(layout(D.id, { ...fresh(D.id), font }), 'uji', fontLoader)).toString('latin1');
        for (const [, n] of pdf.matchAll(/\/BaseFont \/([\w-]+)/g)) seen.add(n);
        expect(pdf, `${D.id}/${font}`).not.toMatch(/\/(lora|playfair|Lora|Playfair)\b/);
      }
    expect([...seen].filter((n) => !/^(Courier|Helvetica|Symbol|Times|ZapfDingbats)/.test(n)).sort()).toEqual(['PraktisinDisplay', 'PraktisinSerif', 'inter', 'jakarta']);
    expect(['jakarta', 'inter', 'lora', 'playfair'].map(pdfFontName)).toEqual(['jakarta', 'inter', 'PraktisinSerif', 'PraktisinDisplay']);
  });

  it('draf lama dengan font lora/playfair tetap terbuka dengan font yang sama', () => {
    for (const font of ['lora', 'playfair']) {
      const old = { ...JSON.parse(exportDraft('kuitansi', fresh('kuitansi'))), exported: '2026-12-01T00:00:00.000Z' };
      old.state.font = font;
      const s = importDraft('kuitansi', JSON.stringify(old));
      expect(s.font).toBe(font);
      const ops = layout('kuitansi', s).pages.flat().filter((o) => o.t === 't');
      expect(ops.some((o) => o.f === font)).toBe(true);
    }
  });
});

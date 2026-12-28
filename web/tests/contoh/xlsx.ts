/* File Excel kecil buatan sendiri untuk uji Sertifikat Massal. */
import { zipSync } from 'fflate';

type Sel = string | number | null;
const x = (s: string) => new TextEncoder().encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + s);
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const kolom = (i: number) => String.fromCharCode(65 + i);
const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

/** `mentah` menggantikan isi lembar pertama; `lain` menambah isi ZIP. Angka bergaya 1 adalah tanggal. */
export const xlsx = (lembar: Record<string, Sel[][]>, o: { mentah?: string; tanggal?: [number, number][]; lain?: Record<string, Uint8Array> } = {}): Buffer => {
  const N = Object.keys(lembar);
  return Buffer.from(zipSync({
    '[Content_Types].xml': x(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${N.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`),
    '_rels/.rels': x(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    'xl/workbook.xml': x(`<workbook ${NS} xmlns:r="${R}"><sheets>${N.map((n, i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`),
    'xl/_rels/workbook.xml.rels': x(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${N.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId99" Type="${R}/styles" Target="styles.xml"/></Relationships>`),
    'xl/styles.xml': x(`<styleSheet ${NS}><fonts count="1"><font/></fonts><fills count="1"><fill/></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="14" applyNumberFormat="1"/></cellXfs></styleSheet>`),
    ...Object.fromEntries(N.map((n, i) => [`xl/worksheets/sheet${i + 1}.xml`, x(!i && o.mentah || `<worksheet ${NS}><sheetData>${lembar[n].map((b, r) => (b.length ? `<row r="${r + 1}">${b.map((s, k) => (s === null ? '' : typeof s === 'number' ? `<c r="${kolom(k)}${r + 1}"${!i && o.tanggal?.some(([p, q]) => p === r && q === k) ? ' s="1"' : ''}><v>${s}</v></c>` : `<c r="${kolom(k)}${r + 1}" t="inlineStr"><is><t xml:space="preserve">${esc(s)}</t></is></c>`)).join('')}</row>` : '')).join('')}</sheetData></worksheet>`)])),
    ...o.lain,
  }));
};
export const lembarMentah = (isi: string) => `<worksheet ${NS}><sheetData>${isi}</sheetData></worksheet>`;

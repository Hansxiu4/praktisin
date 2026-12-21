/* Pencarian dokumen: nama, singkatan, sinonim (keys), deskripsi, dan kategori. */
import { DOCS } from '@/lib/documents/registry';
import type { DocDef } from '@/lib/documents/types';

export const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^\w\s]/g, '');

export const searchDocs = (q: string): DocDef[] => {
  const w = norm(q).split(/\s+/).filter(Boolean);
  if (!w.length) return DOCS;
  return DOCS.map((D) => {
    const n = norm(D.name + ' ' + D.short), k = norm(D.keys + ' ' + D.desc + ' ' + D.cat.join(' '));
    let s = 0;
    for (const x of w) {
      if (n.startsWith(x)) s += 6;
      else if (n.includes(x)) s += 4;
      else if (k.includes(x)) s += 1;
      else return [0, D] as const;
    }
    return [s, D] as const;
  })
    .filter((r) => r[0])
    .sort((a, b) => b[0] - a[0])
    .map((r) => r[1]);
};

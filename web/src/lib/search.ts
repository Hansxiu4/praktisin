/* Pencarian dokumen dan tools: nama, singkatan, sinonim (keys), deskripsi, dan kategori. Murni, tanpa registry:
   entrinya disiapkan server (lib/search-index.ts) lalu diteruskan sebagai prop. */
import type { IconKey } from '@/components/Icon';
import type { WarnaTool } from '@/lib/documents/types';

interface Searchable { name: string; short: string; keys: string; desc: string; cat?: string[] }
export interface Entry extends Searchable {
  kind: 'doc' | 'tool';
  id: string;
  href: string;
  col: WarnaTool;
  /** hanya tool; dokumen memakai DocIcon */
  icon?: IconKey;
}
export const KIND: Record<Entry['kind'], string> = { doc: 'Dokumen', tool: 'Tool' };

export const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^\w\s]/g, '');

/** Urutkan L menurut kecocokan dengan q; yang nilainya sama tetap dalam urutan asalnya. */
export const rank = <T extends Searchable>(q: string, L: T[]): T[] => {
  const w = norm(q).split(/\s+/).filter(Boolean);
  if (!w.length) return L;
  return L.map((D) => {
    const n = norm(D.name + ' ' + D.short), k = norm(D.keys + ' ' + D.desc + ' ' + (D.cat || []).join(' '));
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

/** Saran di kotak pencarian: 6 dokumen (5 bila kosong) dan 3 tool. Kuotanya terpisah agar tool tidak menggeser dokumen
    keluar dari daftar. */
export const suggest = (q: string, L: Entry[]): Entry[] => {
  const left = q.trim() ? { doc: 6, tool: 3 } : { doc: 5, tool: 0 };
  return rank(q, L).filter((e) => left[e.kind]-- > 0);
};

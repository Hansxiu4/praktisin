/* Entri pencarian dan navigasi dari registry dokumen dan tools. Hanya untuk komponen server: mengimpornya dari komponen
   klien menarik seluruh registry dokumen ke halaman itu. */
import { DOCS, docHref } from '@/lib/documents/registry';
import { toolHref, TOOLS } from '@/lib/tools/registry';
import type { Entry } from './search';

export const ENTRIES: Entry[] = [
  ...DOCS.map((D): Entry => ({ kind: 'doc', id: D.id, name: D.name, short: D.short, keys: D.keys, desc: D.desc, cat: D.cat, href: docHref(D), col: D.col })),
  ...TOOLS.map((t): Entry => ({ kind: 'tool', id: t.id, name: t.name, short: t.short, keys: t.keys, desc: t.desc, href: toolHref(t), col: t.col, icon: t.icon })),
];

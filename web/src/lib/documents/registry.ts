/* Daftar generator dokumen. Menambah dokumen baru = membuat satu file definisi lalu
   mendaftarkannya di ALL_DOCS. Set live:false untuk menyembunyikannya di seluruh situs. */
import { cv } from './cv';
import { invoice } from './invoice';
import { kuitansi } from './kuitansi';
import { lamaran } from './lamaran';
import { nota } from './nota';
import { penawaran } from './penawaran';
import { resmi } from './resmi';
import { sertifikat } from './sertifikat';
import { CATS } from './shared';
import { suratjalan } from './surat-jalan';
import type { DocDef } from './types';

/** Urutan sama dengan prototipe (dipakai di beranda, direktori, dan galeri). */
const ALL_DOCS: DocDef[] = [invoice, kuitansi, penawaran, suratjalan, nota, cv, lamaran, sertifikat, resmi];

export const DOCS: DocDef[] = ALL_DOCS.filter((d) => d.live);

export const getDoc = (id: string): DocDef | undefined => DOCS.find((d) => d.id === id);
export const getDocBySlug = (slug: string): DocDef | undefined => DOCS.find((d) => d.slug === slug);
export const docHref = (idOrDoc: string | DocDef): string => {
  const d = typeof idOrDoc === 'string' ? getDoc(idOrDoc) : idOrDoc;
  return d ? `/buat/${d.slug}/` : '/dokumen/';
};
/** Breadcrumb halaman editor: dipakai kerangka, editor, dan data terstruktur BreadcrumbList. */
export const docCrumbs = (D: DocDef): [string, string?][] => {
  const [k, name] = CATS.find((c) => c[0] === D.cat[0])!;
  return [['Beranda', '/'], [name, `/dokumen/${k}/`], [D.short]];
};
/** Dokumen bermodel lanskap (pratinjau kartu memakai rasio mendatar). */
export const isLand = (id: string): boolean => ['kuitansi', 'sertifikat'].includes(id);

/** Kolom pembeda draf per jenis: bila salah satunya berbeda dari versi tersimpan, Simpan bertanya dulu agar draf
    dokumen lain (pelanggan, perusahaan, atau penerima lain) tidak tertimpa diam-diam. Jenis lain memakai no bila ada. */
const DISTINCT: Record<string, string[]> = { lamaran: ['co', 'pos'], cv: ['name', 'pos'], sertifikat: ['no', 'name'] };

export const distinctFields = (id: string): string[] => {
  if (DISTINCT[id]) return DISTINCT[id];
  const D = getDoc(id);
  return D?.form.some((s) => s.f.some((f) => f.k === 'no')) ? ['no'] : [];
};

/** Kolom pembeda yang berubah: kunci, label formulir, nilai lama (a) dan baru (b). */
export const distinctChanges = (id: string, before: Record<string, unknown>, after: Record<string, unknown>) => {
  const D = getDoc(id);
  const str = (v: unknown) => (v == null ? '' : String(v));
  return distinctFields(id)
    .filter((k) => str(before[k]) !== str(after[k]))
    .map((k) => ({ k, l: D?.form.flatMap((s) => s.f).find((f) => f.k === k)?.l || k, a: str(before[k]), b: str(after[k]) }));
};

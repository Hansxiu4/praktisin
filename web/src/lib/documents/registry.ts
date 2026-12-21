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
/** Dokumen bermodel lanskap (pratinjau kartu memakai rasio mendatar). */
export const isLand = (id: string): boolean => ['kuitansi', 'sertifikat'].includes(id);

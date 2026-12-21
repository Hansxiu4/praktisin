'use client';
/* Lembar mini dokumen dari mesin tata letak yang sama dengan editor (data contoh). */
import { useMemo } from 'react';
import { thumb } from '@/lib/documents/state';

export function DocSheet({ id, tpl, accent, className = '' }: { id: string; tpl: string; accent?: string | null; className?: string }) {
  const t = useMemo(() => thumb(id, tpl, accent), [id, tpl, accent]);
  return <div className={`sheet ${t.W > t.H ? 'land' : ''} ${className}`.trim()} dangerouslySetInnerHTML={{ __html: t.svg }} />;
}

/** SVG mentah (untuk pemilih template di editor). */
export function ThumbSvg({ id, tpl }: { id: string; tpl: string }) {
  const t = useMemo(() => thumb(id, tpl), [id, tpl]);
  return <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: t.svg }} />;
}

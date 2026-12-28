'use client';
/* Unggah logo, foto, atau tanda tangan. Gambar diproses di perangkat (kanvas), tidak dikirim ke mana pun. */
import Image from 'next/image';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Doc } from '@/lib/engine/doc';
import { renderSvg } from '@/lib/engine/svg';
import type { Field } from '@/lib/documents/types';
import { ambilFoto } from '@/lib/tools/titipan';
import { Icon } from '../Icon';
import { useToast } from '../Toaster';
import { fid, useEditor } from './context';
import { ErrorText } from './fields';

type Img = { src?: string; w?: number; h?: number; sample?: number } | null | undefined;

/** Ubah berkas menjadi gambar data URL yang aman dan kecil. */
export const processImage = async (file: File, kind: 'photo' | 'sig' | 'logo'): Promise<{ src: string; w: number; h: number }> => {
  const bmp = await createImageBitmap(file);
  const c = document.createElement('canvas');
  const g = c.getContext('2d')!;
  const W = bmp.width, H = bmp.height;
  if (kind === 'photo') {
    const w = Math.min(W, H * 0.75), h = w / 0.75;
    c.width = 480;
    c.height = 640;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 480, 640);
    g.drawImage(bmp, (W - w) / 2, (H - h) * 0.3, w, h, 0, 0, 480, 640);
    return { src: c.toDataURL('image/jpeg', 0.88), w: 480, h: 640 };
  }
  const m = Math.min(1, 600 / Math.max(W, H));
  c.width = Math.max(1, (W * m) | 0);
  c.height = Math.max(1, (H * m) | 0);
  g.drawImage(bmp, 0, 0, c.width, c.height);
  return { src: c.toDataURL('image/png'), w: c.width, h: c.height };
};

export const imageProblem = (file: File): string | null => {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return 'Format belum didukung. Pakai PNG atau JPG.';
  if (file.size > 5e6) return 'Ukuran berkas melebihi 5 MB. Kecilkan dulu gambarnya.';
  return null;
};

/** Pratinjau gambar unggahan (data URL di perangkat, tanpa optimasi server); rasio asli dipertahankan oleh CSS. */
function Pic({ v }: { v: NonNullable<Img> }) {
  return <Image src={v.src!} alt="" width={v.w || 68} height={v.h || 68} unoptimized style={{ width: 'auto', height: 'auto' }} />;
}

function Mark({ v, accent }: { v: Img; accent: string }) {
  const svg = useMemo(() => {
    if (!v || v.src) return '';
    const d = new Doc({ W: 60, H: 60, accent });
    d.logo(v as Parameters<Doc['logo']>[0], 6, 6, 48);
    return renderSvg(d.finish());
  }, [v, accent]);
  if (!v) return <Icon name="image" />;
  if (v.src) return <Pic v={v} />;
  return <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: svg }} />;
}

export function UploadLogo({ f, k, value: v }: { f: Field; k: string; value: Img }) {
  const { form, errs, setErr, accent } = useEditor();
  const [drag, setDrag] = useState(false);
  const id = fid(k);
  const kind = f.photo ? 'photo' : f.sig ? 'sig' : 'logo';
  const toast = useToast();
  const take = useCallback(async (file?: File | null) => {
    if (!file) return;
    const bad = imageProblem(file);
    if (bad) { setErr(k, bad); return; }
    try {
      const img = await processImage(file, kind);
      form.setValue(k, img);
      setErr(k, null);
      return true;
    } catch {
      setErr(k, 'Gambar tidak bisa dibaca. Coba berkas lain.');
    }
  }, [form, k, kind, setErr]);
  /* foto dari tool Pas Foto, lewat memori dan sekali ambil */
  useEffect(() => {
    const foto = kind === 'photo' ? ambilFoto() : null;
    if (!foto) return;
    const lama = form.getValues(k);
    void take(foto).then((ok) => { if (ok) toast('Pas foto dipasang di CV.', 'ok', ['Urungkan', () => form.setValue(k, lama)]); });
  }, [form, k, kind, take, toast]);
  return (
    <div className="fd" data-f={k}>
      <span className="lb" id={`${id}-l`}>{f.l}</span>
      <div
        className={`up ${drag ? 'drag' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); void take(e.dataTransfer.files[0]); }}
      >
        <div className="pv">
          {f.sig || f.photo ? (v?.src ? <Pic v={v} /> : <Icon name={f.sig ? 'pen-line' : 'image'} />) : <Mark v={v} accent={accent} />}
        </div>
        <div>
          <div className="ac">
            <input type="file" id={id} accept="image/png,image/jpeg,image/webp" aria-labelledby={`${id}-l`} onChange={(e) => { void take(e.target.files?.[0]); e.target.value = ''; }} />
            <label className="btn out sm" htmlFor={id}><Icon name="upload" /> {v && !v.sample ? 'Ganti' : 'Unggah'}</label>
            {v ? <button type="button" className="btn out sm" onClick={() => { form.setValue(k, null); setErr(k, null); }}>Hapus</button> : null}
          </div>
          {f.h ? <p className="hp">{f.h}</p> : null}
        </div>
      </div>
      <div className="ers"><ErrorText msg={errs[k]} /></div>
    </div>
  );
}

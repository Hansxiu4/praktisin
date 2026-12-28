'use client';
/* Editor potong bersama: gambar yang bisa diputar, diluruskan, dan dipotong dengan tetikus, sentuhan, atau keyboard.
   Yang terlihat di sini dihitung oleh lib/tools/gambar/potong.ts, sama dengan yang dipakai saat membuat hasilnya. */
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { bingkai, geser, LURUS_MAKS, potongRasio, tarik, UTUH, type Bentuk, type Kotak, type Sudut } from '@/lib/tools/gambar/potong';
import { Batal, type Pekerja } from '@/lib/tools/gambar/klien';
import { Icon } from '../Icon';

export interface Lihat { file: File; url: string; w: number; h: number; galat?: string }

/** Gambar kecil yang sudah tegak untuk editor. null selama belum siap. */
export function useLihat(pekerja: Pekerja, file: File | null): Lihat | null {
  const [L, setL] = useState<Lihat | null>(null);
  useEffect(() => {
    if (!file) return;
    let hidup = true;
    pekerja.minta({ apa: 'lihat', file, sisi: 1400 }).then(
      (r) => { if (hidup) setL({ file, url: URL.createObjectURL(r.blob), w: r.w, h: r.h }); },
      (e: Error) => { if (hidup && !(e instanceof Batal)) setL({ file, url: '', w: 1, h: 1, galat: e.message }); },
    );
    return () => { hidup = false; };
  }, [file, pekerja]);
  useEffect(() => () => { if (L?.url) URL.revokeObjectURL(L.url); }, [L]);
  return L && L.file === file ? L : null;
}

const SUDUT: [Sudut, string][] = [['ka', 'kiri atas'], ['na', 'kanan atas'], ['kb', 'kiri bawah'], ['nb', 'kanan bawah']];
const PANAH: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const derajat = (n: number) => n.toLocaleString('id-ID') + '°';

interface PropPegangan { s: Sudut | null; rf: number | null; P: Kotak; sibuk: boolean; label: string; ubah: (s: Sudut | null, p: Kotak, dx: number, dy: number) => void }
/** Bidang geser (s null) atau pegangan sudut. */
function Pegangan({ s, rf, P, sibuk, label, ubah }: PropPegangan) {
  const awal = useRef<{ x: number; y: number; p: Kotak } | null>(null);
  const lepas = () => { awal.current = null; };
  return (
    <button
      type="button" className={s ? `pt-s pt-${s}` : 'pt-m'} aria-label={label} disabled={sibuk}
      onPointerDown={(e) => {
        if (e.button) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        awal.current = { x: e.clientX, y: e.clientY, p: P };
      }}
      onPointerMove={(e) => {
        const a = awal.current, r = e.currentTarget.closest('.pt-b')!.getBoundingClientRect();
        if (a) ubah(s, a.p, (e.clientX - a.x) / r.width, (e.clientY - a.y) / r.height);
      }}
      onPointerUp={lepas} onPointerCancel={lepas}
      onKeyDown={(e) => {
        const d = PANAH[e.key];
        if (!d) return;
        e.preventDefault();
        const n = e.shiftKey ? 0.1 : 0.01;
        if (!s || !rf) return ubah(s, P, d[0] * n, d[1] * n);
        // dengan rasio terkunci, satu arah panah sudah cukup untuk membesarkan atau mengecilkan
        const sx = s[0] === 'k' ? -1 : 1, sy = s[1] === 'a' ? -1 : 1, besar = (d[0] * sx + d[1] * sy) * n;
        ubah(s, P, besar * sx, besar * sy / rf);
      }}
    />
  );
}

interface Prop {
  L: Lihat; bentuk: Bentuk; sibuk: boolean;
  onUbah: (b: Bentuk) => void;
  /** garis bantu di dalam potongan; tidak ikut ke hasil */
  bantu?: React.ReactNode;
}
export function EditorPotong({ L, bentuk: B, sibuk, onUbah, bantu }: Prop) {
  const F = bingkai(L.w, L.h, B), rf = B.rasio ? B.rasio * F.h / F.w : null, P = B.potong;
  const ubah = (s: Sudut | null, p: Kotak, dx: number, dy: number) => onUbah({ ...B, potong: s ? tarik(p, s, dx, dy, rf) : geser(p, dx, dy) });
  const putar = (n: 90 | 270) => {
    const b: Bentuk = { ...B, putar: ((B.putar + n) % 360) as Bentuk['putar'] }, f = bingkai(L.w, L.h, b);
    onUbah({ ...b, potong: potongRasio(f.w, f.h, b.rasio) });
  };
  const pc = (v: number) => `${v * 100}%`;
  return (
    <div className="pt">
      <div className="pt-w">
        <div className="pt-b" style={{ '--r': F.w / F.h } as React.CSSProperties}>
          <span className="pt-g">
            <Image src={L.url} alt="" width={L.w} height={L.h} unoptimized draggable={false} style={{ width: pc(L.w / F.w), height: pc(L.h / F.h), transform: `translate(-50%,-50%) rotate(${B.putar + B.lurus}deg)` }} />
          </span>
          <div className="pt-k" style={{ left: pc(P.x), top: pc(P.y), width: pc(P.w), height: pc(P.h) }}>
            {bantu ?? <svg viewBox="0 0 3 3" preserveAspectRatio="none" aria-hidden="true"><path d="M1 0V3M2 0V3M0 1H3M0 2H3" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="1" vectorEffect="non-scaling-stroke" /></svg>}
            <Pegangan s={null} rf={rf} P={P} ubah={ubah} sibuk={sibuk} label="Geser potongan, pakai tombol panah" />
            {SUDUT.map(([s, n]) => <Pegangan key={s} s={s} rf={rf} P={P} ubah={ubah} sibuk={sibuk} label={`Ubah ukuran potongan dari sudut ${n}, pakai tombol panah`} />)}
          </div>
        </div>
      </div>
      <div className="pt-t">
        <button type="button" className="btn out" disabled={sibuk} onClick={() => putar(270)}><Icon name="rotate-ccw" /> Putar kiri</button>
        <button type="button" className="btn out" disabled={sibuk} onClick={() => putar(90)}><Icon name="rotate-cw" /> Putar kanan</button>
        <div className="vd-w">
          <label htmlFor="pt-lurus">Luruskan: {derajat(B.lurus)}</label>
          <input id="pt-lurus" type="range" min={-LURUS_MAKS} max={LURUS_MAKS} step="0.5" value={B.lurus} disabled={sibuk} aria-valuetext={derajat(B.lurus)} onChange={(e) => onUbah({ ...B, lurus: +e.target.value })} />
        </div>
        <button type="button" className="btn out" disabled={sibuk} onClick={() => onUbah({ ...UTUH, rasio: B.rasio, potong: potongRasio(L.w, L.h, B.rasio) })}>Atur ulang</button>
      </div>
    </div>
  );
}

/** Tempat editor sebelum gambarnya siap, supaya tombol di bawahnya tidak bergeser. */
export const TungguPotong = ({ w, h }: { w: number; h: number }) => (
  <div className="pt"><div className="pt-w"><div className="pt-b" style={{ '--r': w / h } as React.CSSProperties} /></div><p className="pt-u">Menyiapkan gambar...</p></div>
);

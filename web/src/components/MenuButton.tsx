'use client';
/* Tombol yang membuka menu pilihan (pola menu WAI-ARIA). Desktop: menu tarik-turun;
   HP (CSS, lebar <= 640px): lembar bawah dengan target sentuh minimal 44 px.
   Keyboard: Enter/Spasi/Panah membuka, Panah atas/bawah, Home/End berpindah, Escape/Tab menutup. */
import { Fragment, useEffect, useId, useRef, useState } from 'react';
import { Icon, type IconKey } from './Icon';

export interface MenuItem {
  key: string;
  icon: IconKey;
  /** nama pilihan (tebal) */
  label: string;
  /** kegunaan dalam satu baris singkat */
  hint: string;
  /** awal kelompok baru (garis pemisah di atasnya) */
  sep?: boolean;
  mark?: string;
}

interface Props {
  /** label aksesibel tombol */
  label: string;
  /** judul menu (tampil di lembar bawah) */
  title: string;
  items: MenuItem[];
  onSelect: (key: string) => void;
  icon?: IconKey;
  text?: string;
  className?: string;
  disabled?: boolean;
  /** pilihan yang difokuskan saat menu dibuka */
  initial?: string | null;
  /** arah buka di layar lebar */
  up?: boolean;
  id?: string;
}

export function MenuButton({ label, title, items, onSelect, icon = 'chevron-down', text, className = 'btn out sm', disabled, initial, up, id }: Props) {
  const [open, setOpen] = useState(false);
  const uid = useId();
  const menuId = `mn-${uid}`;
  const btn = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  /* indeks pilihan yang difokuskan saat menu dibuka (-1 = terakhir) */
  const start = useRef(0);

  const list = () => [...(box.current?.querySelectorAll<HTMLButtonElement>('[role=menuitem]') || [])];
  const close = (focus = true) => {
    setOpen(false);
    if (focus) btn.current?.focus();
  };

  /* fokus awal setelah menu tampil */
  useEffect(() => {
    if (!open) return;
    const L = list();
    L[start.current < 0 ? L.length - 1 : start.current]?.focus();
  }, [open]);

  /* klik di luar menutup */
  useEffect(() => {
    if (!open) return;
    const c = (e: PointerEvent) => {
      const t = e.target as Node;
      /* lapisan gelap lembar bawah ditangani onClick-nya sendiri agar ketukan tidak tembus ke bawah */
      if (!box.current?.contains(t) && !btn.current?.contains(t) && !(t as Element).closest?.('.mnu-ov')) setOpen(false);
    };
    document.addEventListener('pointerdown', c);
    return () => document.removeEventListener('pointerdown', c);
  }, [open]);

  const show = (from: 'first' | 'last' | 'init') => {
    start.current = from === 'last' ? -1 : from === 'first' ? 0 : Math.max(0, items.findIndex((x) => x.key === initial));
    setOpen(true);
  };

  const onBtnKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      show(e.key === 'ArrowDown' ? 'first' : 'last');
    }
  };

  const onMenuKey = (e: React.KeyboardEvent) => {
    const L = list();
    const i = L.indexOf(document.activeElement as HTMLButtonElement);
    const go = (n: number) => { e.preventDefault(); L[(n + L.length) % L.length]?.focus(); };
    if (e.key === 'ArrowDown') go(i + 1);
    else if (e.key === 'ArrowUp') go(i - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(L.length - 1);
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'Tab') close(false);
  };

  const pick = (k: string) => {
    close();
    onSelect(k);
  };

  return (
    <div className="mwrap">
      <button ref={btn} type="button" id={id} className={className} aria-label={label} aria-haspopup="menu" aria-expanded={open}
        aria-controls={open ? menuId : undefined} disabled={disabled} onKeyDown={onBtnKey}
        onClick={() => (open ? close() : show('init'))}>
        <Icon name={icon} />{text ? <span>{text}</span> : null}
      </button>
      {open ? (
        <>
          <div className="mnu-ov" aria-hidden="true" onClick={() => close()} />
          <div ref={box} className={`mnu ${up ? 'mnu-up' : ''}`.trim()} onKeyDown={onMenuKey}>
            <p className="mnu-t" id={`${menuId}-t`}>{title}</p>
            <div role="menu" id={menuId} aria-labelledby={`${menuId}-t`}>
              {items.map((x) => (
                <Fragment key={x.key}>
                  {x.sep ? <div role="separator" className="sep" /> : null}
                  <button type="button" role="menuitem" tabIndex={-1} data-k={x.key} onClick={() => pick(x.key)}>
                    <Icon name={x.icon} />
                    <span><b>{x.label}</b> — {x.hint}</span>
                    {x.mark ? <small>{x.mark}</small> : null}
                  </button>
                </Fragment>
              ))}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

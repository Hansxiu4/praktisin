'use client';
/* Keadaan UI situs bersama: dialog pencarian dan menu seluler. */
import { createContext, useContext, useMemo, useState } from 'react';

interface Ui { searchOpen: boolean; setSearchOpen: (v: boolean) => void; menuOpen: boolean; setMenuOpen: (v: boolean) => void }
const Ctx = createContext<Ui>({ searchOpen: false, setSearchOpen: () => {}, menuOpen: false, setMenuOpen: () => {} });
export const useSiteUi = () => useContext(Ctx);

export function SiteUi({ children }: { children: React.ReactNode }) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const v = useMemo(() => ({ searchOpen, setSearchOpen, menuOpen, setMenuOpen }), [searchOpen, menuOpen]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}

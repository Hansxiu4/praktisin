/* Render Navbar asli dengan React di Node, untuk keadaan yang tidak ada di situs (6 menu tanpa Tools).
   Dijalankan fondasi.spec.ts lewat tsx, karena Playwright mengubah JSX menjadi objeknya sendiri, bukan elemen React.
   Keluaran: JSON { enam, tujuh } berisi HTML <header>. */
import { PathnameContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime';
import { renderToString } from 'react-dom/server';
import { Navbar } from '@/components/Navbar';
import { ENTRIES } from '@/lib/search-index';

const render = (tools: boolean) => renderToString(
  <PathnameContext.Provider value="/"><Navbar entries={ENTRIES} tools={tools} /></PathnameContext.Provider>,
);
process.stdout.write(JSON.stringify({ enam: render(false), tujuh: render(true) }));

/* Navbar dengan data dari registry (komponen server), agar kode registry tidak ikut ke browser. */
import { ENTRIES } from '@/lib/search-index';
import { toolsPublic } from '@/lib/tools/registry';
import { Navbar } from './Navbar';

export const SiteNav = () => <Navbar entries={ENTRIES} tools={toolsPublic()} />;

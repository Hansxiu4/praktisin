'use client';
/* Ruang kerja generator: formulir dari skema, validasi, pratinjau langsung, draf (termasuk ekspor/impor
   file cadangan), dan unduh PDF/PNG/JPG atau bagikan. */
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useForm } from 'react-hook-form';
import { chooseTemplate, emptyDocument } from '@/lib/actions';
import { docCrumbs, getDoc } from '@/lib/documents/registry';
import { sampleFields, type SampleField } from '@/lib/documents/sample';
import { clone, fresh, layout } from '@/lib/documents/state';
import type { DocDef, DocState, Section } from '@/lib/documents/types';
import { errorInFields, validate, type Errors } from '@/lib/documents/validate';
import type { DocData } from '@/lib/engine/doc';
import type { Choice } from '@/lib/export/formats';
import { ackLoaded, edit, getGen, getState, getVersion, isReady, subscribe, whenReady } from '@/lib/store';
import { useAsk } from './AskDialog';
import { LogoMark } from './BrandLogo';
import { Crumb } from './Crumb';
import { DocumentPreview } from './DocumentPreview';
import { useDownload } from './DownloadProvider';
import { DownloadMenu } from './DownloadMenu';
import { DraftMenu } from './DraftMenu';
import { FormSection, LOOK } from './FormSection';
import { Icon } from './Icon';
import { editorRef } from './LeaveGuard';
import { useToast } from './Toaster';
import { useSaveDraft } from './useSaveDraft';
import { Ctx, fid, type EditorCtx } from './editor/context';
import { TemplatePicker } from './editor/TemplatePicker';

/* bagian yang terbuka dan draf yang sudah diberi tahu, bertahan selama tab terbuka (seperti prototipe) */
const OPEN: Record<string, Set<string>> = {};
const SEEN = new Set<string>();
const noop = () => () => {};
/** Batas menunggu draf terakhir dibaca sebelum editor tetap ditampilkan (draf yang datang sesudahnya hanya dimuat
    bila pengguna belum mengubah apa pun). */
const WAIT_MS = 600;

export function DocumentEditor({ id }: { id: string }) {
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  useSyncExternalStore(subscribe, getVersion, () => 0);
  const ready = useSyncExternalStore(subscribe, () => isReady(id), () => false);
  const [late, setLate] = useState(false);
  useEffect(() => {
    void whenReady(id);
    const t = setTimeout(() => setLate(true), WAIT_MS);
    return () => clearTimeout(t);
  }, [id]);
  /* pemberitahuan draf rusak, tampilan diganti, atau draf tidak dibuka: components/DraftNotices.tsx */
  const gen = mounted ? getGen(id) : -1;
  if (!mounted || (!ready && !late)) return <EditorSkeleton id={id} />;
  return <Editor key={gen} id={id} />;
}

/** Breadcrumb, judul, dan kalimat pembuka. Dipakai kerangka dan editor agar isi dan posisinya selalu sama. */
function EditorIntro({ D }: { D: DocDef }) {
  return (
    <>
      <Crumb items={docCrumbs(D)} />
      <h1>Buat {D.short}</h1>
      <p className="sub">{D.lead} Kolom bertanda <span style={{ color: 'var(--err)' }}>*</span> wajib diisi.</p>
    </>
  );
}

/** Kerangka saat render statis dan selama draf terakhir dibaca dari penyimpanan browser. Hanya teks dan ruang kosong,
    tanpa tombol atau kolom. .mtabs kosong menahan tinggi bilah tab di HP. */
function EditorSkeleton({ id }: { id: string }) {
  return (
    <div id="v-editor" className="ed wait" data-tab="isi">
      <div className="etop" />
      <div className="mtabs" />
      <div className="split"><div className="left">
        <EditorIntro D={getDocOrThrow(id)} />
        <noscript>
          <p className="nojs">Editor ini membutuhkan JavaScript. Aktifkan JavaScript di pengaturan browser, lalu muat ulang halaman. Panduan di bawah tetap bisa dibaca.</p>
        </noscript>
      </div><div className="right"><div className="scr"><div className="pgs"><div className="skel" /></div></div></div></div>
    </div>
  );
}

function Editor({ id }: { id: string }) {
  const S = useSyncExternalStore(subscribe, () => getState(id), () => getState(id));
  const D = useMemo(() => getDocOrThrow(id), [id]);
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const ask = useAsk();
  const { busy, download, replace } = useDownload();
  const form = useForm<DocData>({ defaultValues: clone(S.data), mode: 'onSubmit', shouldUnregister: false });
  const [errs, setErrs] = useState<Errors>({});
  const [exp, setExp] = useState<Set<string>>(() => new Set());
  const [open, setOpen] = useState<Set<string>>(() => (OPEN[id] ||= new Set([D.form[0].id])));
  const [tab, setTab] = useState<'isi' | 'lihat'>('isi');
  const [tpop, setTpop] = useState(false);
  const [zoomKey, setZoomKey] = useState(0);
  /* Tujuan fokus setelah kolom opsional dibuka. Disimpan sebagai state (seperti ItemEditor) agar ikut commit yang sama
     dengan kolomnya: efek yang tertunda dari render sebelumnya tidak bisa menghabiskannya sebelum elemennya ada. */
  const [focusTo, setFocusTo] = useState<{ id: string } | null>(null);

  const set = useCallback((p: Partial<DocState>, why?: 'paper') => {
    edit(id, p);
    if (why === 'paper') setZoomKey((z) => z + 1);
  }, [id]);

  /* nilai formulir -> keadaan dokumen (sumber pratinjau dan PDF); hanya bila isinya benar-benar berubah */
  useEffect(() => {
    let last = JSON.stringify(getState(id).data);
    return form.subscribe({
      formState: { values: true },
      callback: ({ values }) => {
        const j = JSON.stringify(values);
        if (j === last) return;
        last = j;
        edit(id, { data: JSON.parse(j) });
      },
    });
  }, [form, id]);

  useEffect(() => {
    editorRef.id = id;
    return () => { if (editorRef.id === id) editorRef.id = null; };
  }, [id]);

  /* draf dimuat: beri tahu sekali per dokumen */
  useEffect(() => {
    if (S.loaded) {
      ackLoaded(id);
      if (!SEEN.has(id)) {
        SEEN.add(id);
        toast('Draf terakhirmu dimuat dari perangkat ini.', 'info');
      }
    }
  }, [S, id, toast]);

  /* ?template=... dari galeri: pilih template tanpa menghapus data */
  useEffect(() => {
    const t = params.get('template');
    if (t && D.tpls.some((q) => q.id === t)) {
      router.replace(`/buat/${D.slug}/`, { scroll: false });
      if (S.tpl !== t) toast('Template ' + chooseTemplate(id, t) + ' dipilih.');
    }
  }, [params, D, S, id, router, toast]);

  useEffect(() => {
    if (focusTo) document.getElementById(focusTo.id)?.focus();
  }, [focusTo]);

  const curCode = (S.data.cur as string) || 'IDR';
  const tplDef = D.tpls.find((t) => t.id === S.tpl)!;
  const accent = S.accent || tplDef.accent;

  const recheck = useCallback((k: string, only?: boolean) => {
    const m = validate(D, form.getValues())[k];
    setErrs((E) => {
      if (only && !E[k]) return E;
      if ((m || undefined) === E[k]) return E;
      const n = { ...E };
      if (m) n[k] = m;
      else delete n[k];
      return n;
    });
  }, [D, form]);
  const setErr = useCallback((k: string, m: string | null) => setErrs((E) => {
    const n = { ...E };
    if (m) n[k] = m;
    else delete n[k];
    return n;
  }), []);
  const clearErrs = useCallback((p: string) => setErrs((E) => Object.fromEntries(Object.entries(E).filter(([k]) => !k.startsWith(p)))), []);
  const expand = useCallback((k: string) => {
    if (k === 'taxOn') {
      form.setValue('taxOn', true);
      setFocusTo({ id: 'f-tax' });
      return;
    }
    setExp((s) => new Set(s).add(k));
    setFocusTo({ id: k === 'disc' || k === 'fee' ? 'f-' + k : fid(k) });
  }, [form]);

  const ctx: EditorCtx = { id, D, S, form, errs, recheck, setErr, clearErrs, exp, expand, set, curCode, accent };

  const secs: Section[] = useMemo(() => [...D.form, LOOK], [D]);
  const doc = useMemo(() => layout(id, S), [id, S]);

  const setOpenS = (f: (s: Set<string>) => Set<string>) => setOpen((s) => (OPEN[id] = f(new Set(s))));
  const headTop = () => (innerWidth > 1020 ? 84 : 126);

  const goNext = (c: Section, n: Section) => {
    const E = validate(D, form.getValues());
    const mine = Object.keys(E).filter((k) => errorInFields(k, c.f));
    if (mine.length) {
      setErrs((o) => ({ ...o, ...Object.fromEntries(mine.map((k) => [k, E[k]])) }));
      requestAnimationFrame(() => {
        const q = (document.querySelector(`.fs[data-s="${c.id}"] [aria-invalid=true]`) as HTMLElement) || document.getElementById(mine[0] === 'disc' || mine[0] === 'tax' ? 'f-' + mine[0] : fid(mine[0]));
        q?.scrollIntoView({ block: 'center' });
        q?.focus({ preventScroll: true });
      });
      return;
    }
    setOpenS((s) => { s.delete(c.id); s.add(n.id); return s; });
    requestAnimationFrame(() => {
      const h = document.getElementById('sh-' + n.id);
      if (!h) return;
      h.focus({ preventScroll: true });
      scrollTo({ top: scrollY + h.getBoundingClientRect().top - headTop() });
    });
  };

  /* "Perbaiki Dulu": tab Isi Data, buka bagiannya, fokus ke kolom contoh pertama setelah dialog benar-benar tertutup
     (dialog mengembalikan fokus ke tombol pemicu saat dilepas) */
  const fix = (L: SampleField[]) => {
    const f = L[0];
    setTab('isi');
    setOpenS((s) => s.add(f.sec));
    const focus = () => {
      if (document.getElementById('dask')) return void setTimeout(focus, 16);
      setTimeout(() => {
        const el = document.getElementById(fid(f.path));
        const q = el && el.getClientRects().length ? el : (document.querySelector(`[data-f="${f.path}"] button, [data-f="${f.path}"] input:not([type=file])`) as HTMLElement | null) || el;
        q?.scrollIntoView({ block: 'center' });
        q?.focus({ preventScroll: true });
      }, 0);
    };
    focus();
  };

  const get = async (c: Choice = 'pdf') => {
    const o = c === 'share-pdf' ? { fmt: 'pdf' as const, share: true } : c === 'share-jpg' ? { fmt: 'jpg' as const, share: true } : { fmt: c };
    const E = await download(id, { ...o, onFix: fix });
    if (!E) return;
    setErrs(E);
    setTab('isi');
    setOpenS((s) => {
      D.form.forEach((c) => { if (Object.keys(E).some((k) => errorInFields(k, c.f))) s.add(c.id); });
      return s;
    });
    const n = Object.keys(E).length;
    requestAnimationFrame(() => {
      const first = (document.querySelector('#form [aria-invalid=true]') as HTMLElement) || document.getElementById('f-disc');
      first?.scrollIntoView({ block: 'center' });
      first?.focus({ preventScroll: true });
    });
    toast(n > 1 ? `Ada ${n} kolom yang perlu diperbaiki.` : Object.values(E)[0], 'err');
  };
  const pdf = () => get('pdf');

  const saveDraft = useSaveDraft();
  const save = useCallback(() => void saveDraft(id), [id, saveDraft]);

  /* Ctrl/Cmd+S menyimpan draf */
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        save();
      }
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [save]);

  const reset = async () => {
    const r = await ask('Atur ulang formulir?', 'Isian saat ini akan diganti. Draf yang sudah tersimpan tidak berubah sampai kamu menyimpan lagi.', [
      ['stay', 'Batal', 'out'], ['sample', 'Isi Data Contoh', 'out'], ['empty', 'Kosongkan Formulir', 'dng'],
    ]);
    if (r === 'empty') replace(id, emptyDocument(id), 'Formulir dikosongkan.');
    else if (r === 'sample') replace(id, fresh(id), 'Data contoh dimuat.');
  };

  const pickTpl = (tid: string) => set({ tpl: tid, accent: null, font: null });

  const switchTab = (t: 'isi' | 'lihat') => {
    setTab(t);
    scrollTo(0, 0);
    setZoomKey((z) => z + 1);
  };

  /* tutup popover template saat klik di luar atau Escape */
  useEffect(() => {
    if (!tpop) return;
    const c = (e: MouseEvent) => { if (!(e.target as Element).closest('#tpop,#tpop-b')) setTpop(false); };
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { setTpop(false); document.getElementById('tpop-b')?.focus(); } };
    document.addEventListener('click', c);
    document.addEventListener('keydown', k);
    return () => { document.removeEventListener('click', c); document.removeEventListener('keydown', k); };
  }, [tpop]);

  const title = D.file(S.data).trim() || D.short;
  /* banner contoh mengikuti hasil deteksi per kolom, bukan flag sample */
  const left = useMemo(() => sampleFields(D, S).length, [D, S]);
  const full = useMemo(() => sampleFields(D, fresh(id)).length, [D, id]);
  const stat = S.dirty ? 'Belum disimpan' : S.saved ? 'Draf tersimpan' : S.sample ? 'Data contoh' : 'Dokumen baru';

  return (
    <Ctx.Provider value={ctx}>
      <div id="v-editor" className="ed" data-tab={tab}>
        <div className="etop">
          <Link className="logo" href="/" aria-label="Praktisin, ke beranda"><LogoMark /></Link>
          <span className="sep" />
          <Link className="ib" href="/dokumen/" aria-label="Kembali ke semua dokumen"><Icon name="arrow-left" /></Link>
          <div className="ttl"><b id="etitle">{title}</b><span className={`stat ${S.dirty ? 'dirty' : S.saved ? 'saved' : ''}`} id="stat">{stat}</span></div>
          <button type="button" className="btn gho sm" aria-label="Atur Ulang Formulir" onClick={reset}><Icon name="rotate-ccw" /><span>Atur Ulang</span></button>
          <div className="drgrp">
            <button type="button" className="btn out sm" aria-label="Simpan Draf di perangkat ini" onClick={save}><Icon name="save" /><span>Simpan Draf</span></button>
            <DraftMenu id={id} />
          </div>
          <DownloadMenu className="dlb" id={id} busy={busy} onPick={get} />
        </div>
        <div className="mtabs" role="tablist" aria-label="Tampilan editor">
          {(['isi', 'lihat'] as const).map((t) => (
            <button key={t} type="button" role="tab" id={`tab-${t}`} aria-controls={`p-${t}`} aria-selected={tab === t} tabIndex={tab === t ? 0 : -1}
              onClick={() => switchTab(t)}
              onKeyDown={(e) => { if (/Arrow(Left|Right)/.test(e.key)) { const n = tab === 'isi' ? 'lihat' : 'isi'; switchTab(n); document.getElementById('tab-' + n)?.focus(); } }}>
              {t === 'isi' ? 'Isi Data' : 'Pratinjau'}
            </button>
          ))}
        </div>
        <div className="split">
          <div className="left" id="p-isi" role="tabpanel" aria-labelledby="tab-isi">
            <EditorIntro D={D} />
            <div id="smp">
              {left ? (
                <div className="sample">
                  <Icon name="info" />
                  <span>{S.sample && left === full ? 'Formulir ini berisi data contoh. Ganti langsung, atau mulai dari kosong.' : `Masih ada ${left} kolom berisi data contoh.`}</span>
                  <button type="button" className="btn wht sm" onClick={() => replace(id, emptyDocument(id), 'Formulir dikosongkan.')}>Kosongkan</button>
                </div>
              ) : null}
            </div>
            <form id="form" noValidate autoComplete="off" onSubmit={(e) => e.preventDefault()}>
              {secs.map((c, i) => (
                <FormSection key={c.id} c={c} open={open.has(c.id)} next={secs[i + 1]} busy={busy} onPdf={pdf} pickTpl={pickTpl}
                  onToggle={() => setOpenS((s) => { if (s.has(c.id)) s.delete(c.id); else s.add(c.id); return s; })}
                  onNext={() => goNext(c, secs[i + 1])} />
              ))}
            </form>
            <p className="hp" style={{ marginTop: 20, display: 'flex', gap: 9 }}>
              <Icon name="shield-check" className="s" />
              <span>Isi formulir diproses di browsermu dan tidak dikirim ke server Praktisin. <Link href="/privasi/" style={{ color: 'var(--indigo)' }}>Pelajari privasi</Link></span>
            </p>
          </div>
          <div className="right" id="p-lihat" role="tabpanel" aria-labelledby="tab-lihat">
            <DocumentPreview doc={doc} short={D.short} title={D.file(S.data)} tplName={tplDef.name} resetKey={`${zoomKey}`}
              tpopOpen={tpop} setTpopOpen={setTpop} onPdf={pdf} busy={busy}
              tpop={<><h3 style={{ fontSize: 17, marginBottom: 12 }}>Pilih template</h3><TemplatePicker onPick={pickTpl} /></>} />
          </div>
        </div>
        <div className="mbar">
          <button type="button" className="btn out" onClick={() => switchTab(tab === 'isi' ? 'lihat' : 'isi')}>
            <Icon name="eye" /> <span>{tab === 'isi' ? 'Lihat Pratinjau' : 'Isi Data'}</span>
          </button>
          <DownloadMenu id={id} busy={busy} onPick={get} btnClass="btn pri" up />
        </div>
      </div>
    </Ctx.Provider>
  );
}

function getDocOrThrow(id: string): DocDef {
  const D = getDoc(id);
  if (!D) throw new Error('Dokumen tidak dikenal: ' + id);
  return D;
}

'use client';
/* QR Code untuk link, teks, WhatsApp, dan WiFi. Semua isian hanya ada di memori komponen ini: tidak dikirim, tidak disimpan,
   tidak masuk URL. Isian dibaca dari DOM (seperti Terbilang), dan panel tiap jenis tetap terpasang agar isinya tidak hilang
   saat berpindah jenis. */
import Image from 'next/image';
import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { saveBlob } from '@/lib/export/save';
import { canShareFiles, shareFiles } from '@/lib/export/share';
import { buatQr, gambarQr, MAKS_AJAKAN, type Logo, type Rancangan } from '@/lib/tools/qr/gambar';
import { bacaLink, byteUtf8, isiWifi, MAKS_BYTE, periksaPanjang, type Jenis, type Keamanan } from '@/lib/tools/qr/isi';
import { bacaLogo, buatPdf, buatPng, UKURAN } from '@/lib/tools/qr/keluaran';
import { GELAP, masalahWarna, TERANG } from '@/lib/tools/qr/warna';
import { ambil } from '@/lib/tools/titipan';
import { hurufPesan, linkWa, MAKS_PESAN } from '@/lib/tools/whatsapp/link';
import { bacaNomor } from '@/lib/tools/whatsapp/nomor';
import { Icon } from '../Icon';
import { useToast } from '../Toaster';
import { useTenang } from './bersama';
import { KolomNomor, ucapNomor } from './KolomNomor';

const JENIS: [Jenis, string][] = [['link', 'Link'], ['teks', 'Teks'], ['whatsapp', 'WhatsApp'], ['wifi', 'WiFi']];
const KEAMANAN: [Keamanan, string][] = [['WPA', 'WPA, WPA2, atau WPA3'], ['WEP', 'WEP (router lama)'], ['nopass', 'Tanpa sandi']];

interface Isi {
  jenis: Jenis; link: string; teks: string; nomor: string; pesan: string;
  ssid: string; sandi: string; aman: Keamanan; sembunyi: boolean;
  gelap: string; latar: string; ajakan: string;
}
const AWAL: Isi = { jenis: 'link', link: '', teks: '', nomor: '', pesan: '', ssid: '', sandi: '', aman: 'WPA', sembunyi: false, gelap: GELAP[0][1], latar: TERANG[0][1], ajakan: '' };

const el = <T extends HTMLElement = HTMLInputElement>(box: HTMLElement, s: string) => box.querySelector<T>(s)!;
const pilihan = (box: HTMLElement, nama: string) => box.querySelector<HTMLInputElement>(`[name=${nama}]:checked`)?.value;
const bacaIsi = (box: HTMLElement): Isi => ({
  jenis: pilihan(box, 'q-jenis') as Jenis,
  link: el(box, '#q-link').value, teks: el(box, '#q-teks').value, nomor: el(box, '#q-nomor').value, pesan: el(box, '#q-pesan').value,
  ssid: el(box, '#q-ssid').value, sandi: el(box, '#q-sandi').value, aman: el(box, '#q-aman').value as Keamanan, sembunyi: el(box, '#q-sembunyi').checked,
  // tanpa contoh warna yang terpilih berarti pengguna memakai pemilih warna
  gelap: pilihan(box, 'q-gelap') ?? el(box, '#q-gelap-lain').value, latar: pilihan(box, 'q-latar') ?? el(box, '#q-latar-lain').value,
  ajakan: el(box, '#q-ajakan').value,
});

/** isi: yang masuk ke QR (kosong bila belum siap); galat: pesan untuk jenis yang sedang dipilih. */
const hitung = (o: Isi): { isi: string; galat: string } => {
  if (o.jenis === 'link') {
    const r = bacaLink(o.link);
    return { isi: r.jenis === 'link' ? r.url : '', galat: r.jenis === 'galat' ? `${r.pesan} ${r.contoh}` : r.jenis === 'tanya' ? `Maksudmu ${r.url}? Tekan tombol Ya untuk memakainya.` : '' };
  }
  if (o.jenis === 'teks') return { isi: o.teks.trim() ? o.teks : '', galat: '' };
  if (o.jenis === 'wifi') {
    const r = isiWifi(o);
    return { isi: r.jenis === 'wifi' ? r.isi : '', galat: r.jenis === 'galat' ? r.pesan : '' };
  }
  const r = bacaNomor(o.nomor);
  if (hurufPesan(o.pesan) > MAKS_PESAN) return { isi: '', galat: `Pesan terlalu panjang. Ringkas sampai ${MAKS_PESAN.toLocaleString('id-ID')} karakter.` };
  return { isi: r.jenis === 'nomor' ? linkWa(r.nomor, o.pesan) : '', galat: ucapNomor(r) };
};

/** Alasan QR yang isinya sudah sah tetap tidak dibuat. */
const halangan = (o: Isi, isi: string, logo: boolean): [string, string] | null => {
  const p = periksaPanjang(o.jenis, isi, logo);
  if (p) return ['Isi terlalu panjang untuk dipindai dengan andal.', `Sekarang ${p.byte.toLocaleString('id-ID')} dari ${p.maks} byte (huruf biasa 1 byte, emoji 4 atau lebih). ${p.saran}`];
  const w = masalahWarna(o.gelap, o.latar);
  if (w) return [w, 'Pilih warna QR yang lebih gelap atau latar yang lebih terang.'];
  return hurufPesan(o.ajakan) > MAKS_AJAKAN ? ['Teks ajakan terlalu panjang.', `Ringkas sampai ${MAKS_AJAKAN} karakter.`] : null;
};

const umumkan = (o: Isi, logo: boolean) => {
  const { isi, galat } = hitung(o);
  if (!isi) return galat;
  return halangan(o, isi, logo)?.join(' ') ?? `QR ${JENIS.find(([j]) => j === o.jenis)![1]} siap diunduh.`;
};

const tanpaLangganan = () => () => {};
const bisaBerbagi = () => canShareFiles([new File(['x'], 'qr.png', { type: 'image/png' })]);

function Warna({ nama, judul, L }: { nama: 'q-gelap' | 'q-latar'; judul: string; L: [string, string][] }) {
  return (
    <fieldset className="q-sw">
      <legend>{judul}</legend>
      <div>
        {L.map(([l, v], i) => (
          <label key={v} title={l}><input type="radio" name={nama} value={v} defaultChecked={!i} aria-label={l} /><span style={{ background: v }} /></label>
        ))}
        <input id={`${nama}-lain`} type="color" defaultValue={L[0][1]} aria-label={`${judul} lainnya`} title="Pilih warna sendiri" />
      </div>
    </fieldset>
  );
}

export function QrTool() {
  const toast = useToast();
  const box = useRef<HTMLDivElement | null>(null);
  const [isi, setIsi] = useState(AWAL);
  const [tenang, setTenang] = useTenang(isi);
  const [logo, setLogo] = useState<Logo | null>(null);
  const [logoSalah, setLogoSalah] = useState('');
  const [sibuk, setSibuk] = useState('');
  const berbagi = useSyncExternalStore(tanpaLangganan, bisaBerbagi, () => false);

  const pasang = useCallback((b: HTMLDivElement | null) => {
    box.current = b;
    if (!b) return;
    const t = ambil();
    if (t) {
      el(b, '#q-nomor').value = t.nomor;
      el(b, '#q-pesan').value = t.pesan;
      el(b, '[name=q-jenis][value=whatsapp]').checked = true;
    }
    setIsi(bacaIsi(b));
  }, []);
  const ubah = () => setIsi(bacaIsi(box.current!));
  const ketik = (e: React.FormEvent<HTMLDivElement>) => {
    const t = e.target as HTMLInputElement;
    if (t.type === 'color') box.current!.querySelectorAll<HTMLInputElement>(`[name=${t.id.replace('-lain', '')}]`).forEach((r) => { r.checked = false; });
    ubah();
  };

  const { isi: muatan, galat } = hitung(isi), berhenti = tenang === isi;
  const masalah = muatan ? halangan(isi, muatan, !!logo) : null;
  const { gelap, latar, ajakan } = isi;
  const siap = !!muatan && !masalah;
  const rancangan = useMemo<Rancangan | null>(() => (siap ? { qr: buatQr(muatan, !!logo), gelap, latar, ajakan, logo } : null), [siap, muatan, logo, gelap, latar, ajakan]);
  const gambar = useMemo(() => {
    if (!rancangan) return null;
    const g = gambarQr(rancangan);
    return { ...g, src: 'data:image/svg+xml,' + encodeURIComponent(g.svg) };
  }, [rancangan]);

  const link = bacaLink(isi.link), wifi = isiWifi(isi), nama = JENIS.find(([j]) => j === isi.jenis)![1];
  const galatLink = berhenti && link.jenis === 'galat' ? link : null, tanyaLink = berhenti && link.jenis === 'tanya' ? link : null;
  const galatWifi = berhenti && wifi.jenis === 'galat' ? wifi : null;
  const pesanLebih = hurufPesan(isi.pesan) > MAKS_PESAN;

  const unggah = async (f?: File) => {
    if (!f) return;
    try {
      setLogo(await bacaLogo(f));
      setLogoSalah('');
    } catch (e) {
      setLogoSalah((e as Error).message);
    }
  };
  /** Jalankan pembuatan berkas dengan tombol terkunci dan galat yang terbaca. */
  const kerja = async (apa: string, f: (r: Rancangan) => Promise<void>) => {
    if (!rancangan || sibuk) return;
    setSibuk(apa);
    try {
      await f(rancangan);
    } catch {
      toast(`${apa} gagal dibuat. Coba sekali lagi.`, 'err');
    }
    setSibuk('');
  };
  const dasar = `qr-${isi.jenis}`;
  const png = async (r: Rancangan) => {
    const px = Number(pilihan(box.current!, 'q-ukuran'));
    return new File([await buatPng(r, px)], `${dasar}-${px}px.png`, { type: 'image/png' });
  };
  const simpan = (n: string, b: Blob) => {
    saveBlob(n, b);
    toast('Berkas diunduh. Coba pindai dulu sebelum dicetak banyak.');
  };
  const mati = !siap || !!sibuk;

  return (
    <div className="tb qr" ref={pasang} onInput={ketik}>
      <div className="q-isi">
        <fieldset className="tb-gaya q-jenis">
          <legend>Jenis isi</legend>
          {JENIS.map(([v, l], i) => <label key={v}><input type="radio" name="q-jenis" value={v} defaultChecked={!i} /><span>{l}</span></label>)}
        </fieldset>

        <div className="tb-in" hidden={isi.jenis !== 'link'}>
          <label htmlFor="q-link">Alamat link</label>
          <input id="q-link" className="inp big" type="text" inputMode="url" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="https://tokoku.com" aria-describedby="q-link-info" aria-invalid={!!galatLink || undefined} onBlur={() => setTenang(isi)} />
          <div id="q-link-info" className={galatLink ? 'tb-info bad' : tanyaLink ? 'tb-info ask' : 'tb-info'}>
            {galatLink ? <><Icon name="circle-alert" /><span><b>{galatLink.pesan}</b> {galatLink.contoh}</span></>
              : tanyaLink ? (
                <>
                  <span>Maksudmu <b>{tanyaLink.url}</b>?</span>
                  <button type="button" className="btn out sm" onClick={() => { const k = el(box.current!, '#q-link'); k.value = tanyaLink.url; k.focus(); ubah(); }}>Ya</button>
                </>
              ) : 'Tempel alamat lengkap dari bilah alamat browser.'}
          </div>
        </div>

        <div className="tb-in" hidden={isi.jenis !== 'teks'}>
          <label htmlFor="q-teks">Teks</label>
          <textarea id="q-teks" className="inp" rows={4} autoComplete="off" placeholder="Kode barang, catatan, atau alamat" />
        </div>

        <div className="q-pn" hidden={isi.jenis !== 'whatsapp'}>
          <KolomNomor id="q-nomor" r={bacaNomor(isi.nomor)} tenang={berhenti} onIsi={ubah} onBlur={() => setTenang(isi)} />
          <div className="tb-in">
            <label htmlFor="q-pesan">Pesan pembuka (opsional)</label>
            <textarea id="q-pesan" className="inp" rows={3} autoComplete="off" placeholder="Halo, saya mau tanya..." aria-describedby="q-pesan-info" aria-invalid={pesanLebih || undefined} />
            <p id="q-pesan-info" className={pesanLebih ? 'wa-n bad' : 'wa-n'}>{pesanLebih ? galat : 'Pesan pendek membuat QR lebih mudah dipindai.'}</p>
          </div>
        </div>

        <div className="q-pn" hidden={isi.jenis !== 'wifi'}>
          <div className="tb-in">
            <label htmlFor="q-ssid">Nama jaringan (SSID)</label>
            <input id="q-ssid" className="inp" type="text" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-describedby={galatWifi?.kolom === 'ssid' ? 'q-wifi-info' : undefined} aria-invalid={galatWifi?.kolom === 'ssid' || undefined} />
          </div>
          <div className="tb-in">
            <label htmlFor="q-aman">Jenis keamanan</label>
            <select id="q-aman" className="inp" defaultValue="WPA">{KEAMANAN.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </div>
          <div className="tb-in" hidden={isi.aman === 'nopass'}>
            {/* bukan type=password: sandi perlu dicocokkan, dan browser tidak boleh menawarkan menyimpannya */}
            <label htmlFor="q-sandi">Sandi WiFi</label>
            <input id="q-sandi" className="inp" type="text" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-describedby={galatWifi?.kolom === 'sandi' ? 'q-wifi-info' : undefined} aria-invalid={galatWifi?.kolom === 'sandi' || undefined} />
          </div>
          {galatWifi ? <p id="q-wifi-info" className="tb-info bad"><Icon name="circle-alert" /><b>{galatWifi.pesan}</b></p> : null}
          <label className="tg"><input id="q-sembunyi" type="checkbox" /> Jaringan tersembunyi</label>
          <p className="q-awas"><Icon name="circle-alert" /><span>Siapa pun yang memindai QR ini bisa melihat sandi WiFi-nya. Pakai jaringan tamu bila ada.</span></p>
        </div>
      </div>

      <section className="q-lihat" aria-label="Pratinjau QR">
        <div className={gambar ? 'q-gbr' : 'q-gbr no'}>
          {gambar ? <Image src={gambar.src} alt={`QR ${nama}${ajakan.trim() ? ` dengan ajakan “${ajakan.trim()}”` : ''}`} width={1024} height={Math.round((1024 * gambar.h) / gambar.w)} unoptimized />
            : masalah ? <p className="bad"><Icon name="circle-alert" /><b>{masalah[0]}</b> {masalah[1]}</p>
              : <p><Icon name="qr-code" />Lengkapi isinya, QR muncul di sini.</p>}
        </div>
        {siap && isi.jenis !== 'wifi' ? <p className="q-muat"><b>Isi QR:</b> <span id="q-muatan">{muatan}</span></p> : null}
        {siap ? <p className="wa-n">{byteUtf8(muatan)} dari {logo ? MAKS_BYTE.logo : MAKS_BYTE.polos} byte terpakai</p> : null}
      </section>

      <div className="q-gaya">
        <h2>Tampilan</h2>
        <Warna nama="q-gelap" judul="Warna QR" L={GELAP} />
        <Warna nama="q-latar" judul="Warna latar" L={TERANG} />
        <div className="tb-in">
          <label htmlFor="q-ajakan">Teks ajakan di bawah QR (opsional)</label>
          <input id="q-ajakan" className="inp" type="text" autoComplete="off" placeholder="Pindai untuk memesan" aria-describedby="q-ajakan-info" aria-invalid={hurufPesan(ajakan) > MAKS_AJAKAN || undefined} />
          <p id="q-ajakan-info" className="wa-n">{hurufPesan(ajakan)} dari {MAKS_AJAKAN} karakter</p>
        </div>
        <div className="tb-in" onInput={(e) => e.stopPropagation()}>
          <span className="q-lb" id="q-logo-l">Logo di tengah (opsional)</span>
          <div className="up">
            <div className="pv">{logo ? <Image src={logo.src} alt="Logo terpasang" width={logo.w} height={logo.h} unoptimized style={{ width: 'auto', height: 'auto' }} /> : <Icon name="image" />}</div>
            <div>
              <div className="ac">
                <input type="file" id="q-logo" accept="image/png,image/jpeg,image/webp" aria-labelledby="q-logo-l" aria-describedby="q-logo-info" onChange={(e) => { void unggah(e.target.files?.[0]); e.target.value = ''; }} />
                <label className="btn out sm" htmlFor="q-logo"><Icon name="upload" /> {logo ? 'Ganti' : 'Pilih Logo'}</label>
                {logo ? <button type="button" className="btn out sm" onClick={() => { setLogo(null); setLogoSalah(''); el(box.current!, '#q-logo').focus(); }}>Hapus Logo</button> : null}
              </div>
            </div>
          </div>
          <p id="q-logo-info" className={logoSalah ? 'wa-n bad' : 'wa-n'} role={logoSalah ? 'alert' : undefined}>{logoSalah || `PNG, JPG, atau WebP, maksimal 5 MB. Dengan logo, isi QR maksimal ${MAKS_BYTE.logo} byte.`}</p>
        </div>
      </div>

      <div className="q-unduh">
        <h2>Unduh</h2>
        <p className="q-coba"><b>Coba pindai dulu dengan HP sebelum dicetak banyak.</b></p>
        <fieldset className="tb-gaya q-uk">
          <legend>Lebar PNG</legend>
          {UKURAN.map((u) => <label key={u}><input type="radio" name="q-ukuran" value={u} defaultChecked={u === 1024} /><span>{u} px</span></label>)}
        </fieldset>
        <div className="tb-act">
          <button type="button" className="btn pri" disabled={mati} aria-busy={sibuk === 'PNG'} onClick={() => void kerja('PNG', async (r) => { const f = await png(r); simpan(f.name, f); })}><Icon name="download" /> Unduh PNG</button>
          <button type="button" className="btn out" disabled={mati} onClick={() => void kerja('SVG', async (r) => simpan(`${dasar}.svg`, new Blob([gambarQr(r).svg], { type: 'image/svg+xml' })))}><Icon name="download" /> SVG</button>
          <button type="button" className="btn out" disabled={mati} aria-busy={sibuk === 'PDF'} onClick={() => void kerja('PDF', async (r) => simpan(`${dasar}-a4.pdf`, await buatPdf(r)))}><Icon name="file-down" /> PDF A4</button>
          {berbagi ? (
            <button type="button" className="btn out" disabled={mati} onClick={() => void kerja('Gambar', async (r) => {
              const h = await shareFiles([await png(r)], `QR ${nama}`);
              if (h === 'gesture') toast('Gambar sudah siap. Tekan Bagikan sekali lagi.', 'info');
              if (h === 'fail') toast('Tidak bisa membagikan dari perangkat ini. Unduh PNG saja.', 'err');
            })}><Icon name="share-2" /> Bagikan</button>
          ) : null}
        </div>
      </div>
      <p className="sr" role="status">{umumkan(tenang, !!logo)}</p>
    </div>
  );
}

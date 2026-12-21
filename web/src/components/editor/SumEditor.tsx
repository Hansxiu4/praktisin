'use client';
/* Ringkasan biaya: diskon persen/nominal, biaya tambahan, pajak opsional, dan total. */
import { calc } from '@/lib/engine/calc';
import { curInfo, money, qty } from '@/lib/engine/format';
import type { Field } from '@/lib/documents/types';
import { useEditor } from './context';
import { ErrorText, MoreChips } from './fields';
import { CurrencyInput, NumberInput } from './inputs';

export function SumEditor({ f }: { f: Field }) {
  const { S, form, errs, exp, curCode, recheck, setErr } = useEditor();
  /* sama dengan kolom lain: periksa saat kolom ditinggalkan bila berisi atau sedang salah */
  const blur = (k: string) => (e: React.FocusEvent<HTMLInputElement>) => {
    const v = e.target.value;
    setTimeout(() => { if (v || errs[k]) recheck(k); }, 0);
  };
  const d = S.data;
  const sy = curInfo(curCode)[0];
  const on = (k: string) => !!(+d[k] || exp.has(k) || errs[k]);
  const hide: [string, string][] = ([['disc', 'Diskon'], ['fee', 'Biaya Tambahan']] as [string, string][]).filter((q) => !on(q[0]));
  if (f.tax && !d.taxOn) hide.push(['taxOn', 'Pajak']);
  const nominal = d.discType === 'nominal';
  const r = calc(d, curCode);
  const row = (a: string, b: string) => <div key={a}><span>{a}</span><span>{b}</span></div>;
  const pl = { '--pl': `${22 + sy.length * 11}px` } as React.CSSProperties;
  return (
    <div className="sum" id="sum">
      <MoreChips list={hide} />
      <div className="opt">
        {on('disc') ? (
          <div className="fd" data-f="disc">
            <label htmlFor="f-disc">Diskon</label>
            <div className="jn">
              {nominal ? (
                <CurrencyInput key="dn" name="disc" id="f-disc" zeroBlank placeholder="0" aria-describedby="f-disc-e" aria-invalid={errs.disc ? true : undefined} onValue={() => recheck('disc', true)} onBlur={blur('disc')} />
              ) : (
                <NumberInput key="dp" name="disc" id="f-disc" zeroBlank placeholder="0" aria-describedby="f-disc-e" aria-invalid={errs.disc ? true : undefined} onValue={() => recheck('disc', true)} onBlur={blur('disc')} />
              )}
              <div className="segx" role="group" aria-label="Jenis diskon">
                {(['percent', 'nominal'] as const).map((t) => (
                  <button key={t} type="button" aria-pressed={t === 'nominal' ? nominal : !nominal} aria-label={t === 'nominal' ? 'Nominal' : 'Persen'} onClick={() => {
                    form.setValue('discType', t);
                    form.setValue('disc', '');
                    setErr('disc', null);
                    setTimeout(() => document.getElementById('f-disc')?.focus(), 0);
                  }}>{t === 'nominal' ? sy : '%'}</button>
                ))}
              </div>
            </div>
            <div className="ers" id="f-disc-e"><ErrorText msg={errs.disc} /></div>
          </div>
        ) : null}
        {on('fee') ? (
          <div className="fd" data-f="fee">
            <label htmlFor="f-fee">Biaya tambahan</label>
            <div className="mon" style={pl}>
              <span aria-hidden="true">{sy}</span>
              <CurrencyInput name="fee" id="f-fee" zeroBlank placeholder="0" />
            </div>
          </div>
        ) : null}
        {+d.fee ? (
          <div className="fd full">
            <label htmlFor="f-feeName">Nama biaya tambahan</label>
            <input className="inp" id="f-feeName" maxLength={40} placeholder="Contoh: Ongkos kirim" {...form.register('feeName')} />
          </div>
        ) : null}
        {f.tax && d.taxOn ? (
          <>
            <label className="tg full">
              <input type="checkbox" id="f-taxOn" checked onChange={(e) => { form.setValue('taxOn', e.target.checked); setErr('tax', null); }} /> Pajak dihitung setelah diskon
            </label>
            <div className="fd">
              <label htmlFor="f-taxName">Nama pajak</label>
              <input className="inp" id="f-taxName" maxLength={24} {...form.register('taxName')} />
            </div>
            <div className="fd" data-f="tax">
              <label htmlFor="f-tax">Tarif pajak (%)</label>
              <NumberInput name="tax" id="f-tax" placeholder="Isi tarif yang berlaku" aria-describedby="f-tax-e" aria-invalid={errs.tax ? true : undefined} onValue={() => recheck('tax', true)} onBlur={blur('tax')} />
              <div className="ers" id="f-tax-e"><ErrorText msg={errs.tax} /></div>
            </div>
          </>
        ) : null}
      </div>
      <div className="tots" id="tots" aria-live="polite">
        {row('Subtotal', money(r.sub, curCode))}
        {r.disc ? row('Diskon', '-' + money(r.disc, curCode)) : null}
        {d.taxOn ? row((d.taxName || 'Pajak') + ' ' + (qty(d.tax) || 0) + '%', money(r.tax, curCode)) : null}
        {r.fee ? row(d.feeName || 'Biaya tambahan', money(r.fee, curCode)) : null}
        <div className="big"><span>Total</span><span>{money(r.total, curCode)}</span></div>
      </div>
    </div>
  );
}

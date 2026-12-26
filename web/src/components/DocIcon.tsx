/* Ikon jenis dokumen: tiap ikon meniru bentuk dokumennya, dengan lipatan sudut dari logo. */
import type { WarnaTool } from '@/lib/documents/types';

const pg = <><path className="b" d="M13 4h16l9 9v28a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Z" /><path className="f" d="M29 4v7a2 2 0 0 0 2 2h7Z" /></>;
const wide = <><path className="b" d="M6 9h29l8 8v19a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V11a2 2 0 0 1 1-2Z" /><path className="f" d="M35 9v6a2 2 0 0 0 2 2h6Z" /></>;

const A: Record<string, React.ReactNode> = {
  invoice: <>{pg}<path className="l" d="M15 13h7M15 21h11M31 21h2M15 26.500h9M31 26.500h2" /><rect className="s" x="22" y="32" width="11.5" height="6" rx="1.5" /></>,
  kuitansi: <>{wide}<path className="l" d="M11 17h10M11 23h22" /><rect className="s" x="11" y="29" width="13" height="5.5" rx="1.5" /><path className="l" d="m30 31.5 2.3 2.3 4.2-4.6" /></>,
  penawaran: <>{pg}<path className="l" d="M15 13h7M15 20h17M15 25h8" /><path className="s" d="M25.5 28h7.200a2 2 0 0 1 1.4.600l7 7a2 2 0 0 1 0 2.800l-6 6a2 2 0 0 1-2.8 0l-7-7a2 2 0 0 1-.6-1.400V30a2 2 0 0 1 .8-2Z" /><circle className="w" cx="29.5" cy="32.2" r="1.6" /></>,
  suratjalan: <>{pg}<path className="l" d="M15 13h7M15 20h17" /><path className="s" d="M15 26h16v11H15zM32.5 29.500h5.200l3.8 3.700V37h-9Z" /><circle className="h" cx="21" cy="38.5" r="2.9" /><circle className="h" cx="36" cy="38.5" r="2.9" /></>,
  nota: <><path className="b" d="M12 4h17l7 7v33l-4-3-4 3-4-3-4 3-4-3-4 3V7a3 3 0 0 1 0-3Z" /><path className="f" d="M29 4v5a2 2 0 0 0 2 2h5Z" /><path className="l" d="M17 12h7M17 18h6M29 18h2M17 23h8M29 23h2" /><rect className="s" x="17" y="29" width="14" height="5" rx="1.5" /></>,
  cv: <>{pg}<circle className="s" cx="18.5" cy="14" r="3.6" /><path className="s" d="M12.5 25a6 6 0 0 1 12 0Z" /><path className="l" d="M29 20h4M29 25h4M15 31h18M15 36.500h12" /></>,
  lamaran: <>{pg}<path className="l" d="M15 13h7M15 19h17" /><rect className="s" x="5" y="25" width="26" height="18" rx="2.5" /><path className="k" d="m7.5 28.5 10.5 7.5 10.5-7.5" /></>,
  sertifikat: <>{wide}<path className="l" d="M11 17h15M11 22h11M11 33h8" /><path className="s" d="m30 32-2.5 10.5 5-2.7 5 2.700L35 32Z" /><circle className="s" cx="32.5" cy="28" r="6" /><circle className="w" cx="32.5" cy="28" r="2.3" /></>,
  resmi: <>{pg}<rect className="s" x="15" y="10" width="9" height="5" rx="1.5" /><path className="l" d="M15 20h18M15 25.500h18M15 31h7" /><circle className="h" cx="31" cy="36" r="5.6" /><circle className="s" cx="31" cy="36" r="2.3" /></>,
};

export function DocIcon({ doc, size = '' }: { doc: { id: string; col: WarnaTool }; size?: '' | 's' | 'l' }) {
  return (
    <svg className={`di ${size} c-${doc.col}`} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      {A[doc.id]}
    </svg>
  );
}

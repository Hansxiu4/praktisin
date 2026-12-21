import { ImageResponse } from 'next/og';

export const dynamic = 'force-static';

/* Ikon PNG untuk manifest, digambar dari logo yang sama dengan favicon. */
export function GET() {
  const s = 192;
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#FFFFFF' }}>
        <svg width={s * 0.7} height={s * 0.7} viewBox="0 0 32 32">
          <path fill="#4F46E5" fillRule="evenodd" d="M7 2h12l9 9v3.500a8 8 0 0 1-8 8h-6V28a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm7 11v3.500h4a1.75 1.75 0 0 0 0-3.500Z" />
          <path fill="#A5B4FC" d="M19 2l9 9h-7a2 2 0 0 1-2-2Z" />
        </svg>
      </div>
    ),
    { width: s, height: s },
  );
}

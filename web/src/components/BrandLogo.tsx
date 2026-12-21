/* Logo Praktisin: lembar dengan sudut terlipat membentuk huruf P. */
const PATH = 'M7 2h12l9 9v3.500a8 8 0 0 1-8 8h-6V28a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm7 11v3.500h4a1.75 1.75 0 0 0 0-3.500Z';

export function LogoMark({ white = false }: { white?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path fill={white ? '#fff' : '#4F46E5'} fillRule="evenodd" d={PATH} />
      <path fill={white ? '#818CF8' : '#A5B4FC'} d="M19 2l9 9h-7a2 2 0 0 1-2-2Z" />
    </svg>
  );
}

export function BrandLogo({ white = false, label = true }: { white?: boolean; label?: boolean }) {
  return (
    <>
      <LogoMark white={white} />
      {label ? 'Praktisin' : null}
    </>
  );
}

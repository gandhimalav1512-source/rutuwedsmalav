// A fine drawn arrow, not an icon set.
export function Arrow({ back = false }: { back?: boolean }) {
  return (
    <svg data-arrow="" className={back ? 'arrow arrow-back' : 'arrow'} width="22" height="12" viewBox="0 0 22 12" aria-hidden="true" focusable="false">
      <path d="M1 6h19M15 1.5 20 6l-5 4.5" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

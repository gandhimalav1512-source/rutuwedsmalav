'use client';
import { useEffect, useRef, useState } from 'react';

// The night-blooming cereus opens once, over about four seconds, as the last passage
// comes into view: outer petals first, then the inner cup. Reduced motion shows it open.
export function Cereus({ bare = false }: { bare?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'closed' | 'opening' | 'open'>('closed');

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (document.documentElement.getAttribute('data-motion') === 'reduced') { setState('open'); return; }
    const io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) {
        io.disconnect();
        setState('opening');
        setTimeout(() => setState('open'), 4200);
      }
    }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div className={bare ? 'cereus-scene cereus-bare' : 'cereus-scene'} aria-hidden="true">
      {!bare && <img className="pool" data-art="wash" src="/art/pool-indigo.webp" alt="" width={350} height={382} loading="lazy" />}
      <div ref={ref} className="cereus" data-art="cereus" data-state={state} suppressHydrationWarning>
        <img className="cereus-stem" src="/art/stem-cereus.webp" alt="" width={157} height={225} loading="lazy" />
        <img className="cereus-outer" src="/art/cereus-outer.webp" alt="" width={563} height={577} loading="lazy" />
        <img className="cereus-inner" src="/art/cereus-inner.webp" alt="" width={299} height={239} loading="lazy" />
      </div>
      <script dangerouslySetInnerHTML={{ __html: "(function(){var s=document.currentScript,c=s&&s.previousElementSibling;if(c&&document.documentElement.getAttribute('data-motion')==='reduced')c.setAttribute('data-state','open');})();" }} />
    </div>
  );
}

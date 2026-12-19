'use client';
import { useEffect, useState } from 'react';
import { navTarget } from '../navTarget';

const ITEMS = [
  { key: 'home', label: 'Home' },
  { key: 'story', label: 'Story' },
  { key: 'events', label: 'Events' },
  { key: 'venues', label: 'Venue' },
] as const;

const behavior = (): ScrollBehavior => (document.documentElement.getAttribute('data-motion') === 'reduced' ? 'instant' : 'smooth');

function go(want: string) {
  const present = new Set([...document.querySelectorAll<HTMLElement>('[data-nav]')].map(n => n.dataset.nav!));
  const key = navTarget(want, present);
  const el = document.querySelector(`[data-nav="${key}"]`);
  if (key === 'home') window.scrollTo({ top: 0, behavior: behavior() });
  else el?.scrollIntoView({ behavior: behavior(), block: 'start' });
}

// Text-only bar for full invitations. Scrolls within the page; never changes the address.
export function BottomBar() {
  const [active, setActive] = useState<string>('home');
  const [past, setPast] = useState(false);

  useEffect(() => {
    const seen = new Map<string, number>();
    const io = new IntersectionObserver(entries => {
      for (const e of entries) seen.set((e.target as HTMLElement).dataset.nav!, e.isIntersecting ? e.intersectionRatio : 0);
      let best = 'home', score = 0;
      for (const [k, r] of seen) if (r > score) { best = k; score = r; }
      if (score > 0) setActive(best);
    }, { rootMargin: '-35% 0px -45% 0px', threshold: [0, 0.01, 0.25, 0.5, 1] });
    document.querySelectorAll('[data-nav]').forEach(el => io.observe(el));
    const hero = document.querySelector('[data-nav="home"]');
    const top = new IntersectionObserver(([e]) => setPast(!e.isIntersecting), { threshold: 0.1 });
    if (hero) top.observe(hero);
    return () => { io.disconnect(); top.disconnect(); };
  }, []);

  return (
    <>
      {past && (
        <button type="button" className="to-top" onClick={() => go('home')}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3 10l5-5 5 5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="sr-only">Back to top</span>
        </button>
      )}
      <nav className="bottom-bar" data-testid="nav" aria-label="Sections">
        {ITEMS.map(i => (
          <button type="button" key={i.key} aria-current={active === i.key ? 'true' : undefined} onClick={() => go(i.key)}>{i.label}</button>
        ))}
      </nav>
    </>
  );
}

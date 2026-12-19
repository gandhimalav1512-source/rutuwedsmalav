'use client';
import { useEffect, useRef, useState } from 'react';
import type { StoryArt, StoryCard } from '@/lib/types';
import { Cereus } from '@/components/Cereus';

const ART: Record<Exclude<StoryArt, 'cereus'>, { src: string; w: number; h: number }> = {
  twig: { src: '/art/twig-cherry.webp', w: 712, h: 278 },
  blossom: { src: '/art/blossom-turn.webp', w: 94, h: 141 },
  'branch-left': { src: '/art/branch-left.webp', w: 760, h: 494 },
  'branch-right': { src: '/art/branch-right.webp', w: 760, h: 549 },
};

function Art({ art }: { art: StoryArt }) {
  if (art === 'cereus') return <Cereus bare />;
  const a = ART[art];
  return <img className={`story-img story-img-${art}`} data-art={art.startsWith('branch') ? 'branch' : art} src={a.src} alt="" aria-hidden="true" width={a.w} height={a.h} loading="lazy" decoding="async" />;
}

const reduced = () => document.documentElement.getAttribute('data-motion') === 'reduced';

function Chevron({ back = false }: { back?: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" style={back ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M6 3l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Story({ cards }: { cards: StoryCard[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const onScroll = () => {
      const first = el.firstElementChild as HTMLElement | null;
      if (!first) return;
      const step = first.offsetWidth + parseFloat(getComputedStyle(el).columnGap || '0');
      setAt(Math.max(0, Math.min(cards.length - 1, Math.round(el.scrollLeft / step))));
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [cards.length]);

  const go = (i: number) => {
    const el = track.current;
    const card = el?.children[i] as HTMLElement | undefined;
    if (!el || !card) return;
    el.scrollTo({ left: card.offsetLeft - (el.clientWidth - card.offsetWidth) / 2, behavior: reduced() ? 'instant' : 'smooth' });
  };

  return (
    <section className="section story" id="story" data-testid="story" data-nav="story" aria-labelledby="story-h">
      <header className="section-head reveal">
        <p className="eyebrow">Our story</p>
        <h2 className="heading" id="story-h">How we got here.</h2>
        <p className="hint">Swipe sideways</p>
      </header>
      <div className="story-track" ref={track} role="group" aria-roledescription="carousel" aria-label="Our story">
        {cards.map((c, i) => (
          <article className="card story-card" data-testid="story-card" key={i} aria-roledescription="slide" aria-label={`${i + 1} of ${cards.length}`}>
            <div className={`story-art story-art-${c.art}`}><Art art={c.art} /></div>
            <p className="story-no">{String(i + 1).padStart(2, '0')}</p>
            <p className="eyebrow story-label">{c.label}</p>
            <h3 className="story-heading">{c.heading}</h3>
            <p className="story-text">{c.text}</p>
            {c.placeholder && <p className="placeholder-tag">Placeholder</p>}
          </article>
        ))}
      </div>
      <div className="story-controls">
        <button type="button" className="round" onClick={() => go(Math.max(0, at - 1))} disabled={at === 0} aria-label="Previous">
          <Chevron back />
        </button>
        <div className="dots">
          {cards.map((_, i) => (
            <button type="button" key={i} className="dot" aria-label={`Go to ${i + 1} of ${cards.length}`} aria-current={i === at ? 'true' : undefined} onClick={() => go(i)} />
          ))}
        </div>
        <button type="button" className="round" onClick={() => go(Math.min(cards.length - 1, at + 1))} disabled={at === cards.length - 1} aria-label="Next">
          <Chevron />
        </button>
      </div>
    </section>
  );
}

'use client';
import { useEffect, useRef, useState } from 'react';
import { densityFor, framesFor, planFlight } from './blossomPlan';

// Rutu's petals falling on one shared breeze, on a fixed layer underneath every word and
// control. Transform and opacity only; paused on request, on a hidden tab, and absent
// under reduced motion.

type Base = 'on' | 'paused' | 'reduced';

class Fall {
  base: Base = 'on';
  hidden = false;
  anims = new Set<Animation>();
  constructor(public layer: HTMLElement, public onState: (s: Base) => void) {}

  get running() { return this.base === 'on' && !this.hidden; }

  mount() {
    const attr = document.documentElement.getAttribute('data-motion');
    this.base = attr === 'reduced' ? 'reduced' : attr === 'paused' ? 'paused' : 'on';
    if (this.base !== 'reduced') {
      const n = densityFor(window.innerWidth);
      for (let i = 0; i < n; i++) this.fly(true);
    }
    this.apply();
  }

  unmount() {
    this.anims.forEach(a => a.cancel());
    this.anims.clear();
    this.layer.replaceChildren();
  }

  apply() {
    document.documentElement.setAttribute('data-motion', this.base);
    this.onState(this.base);
    this.anims.forEach(a => (this.running ? a.playState === 'paused' && a.play() : a.pause()));
  }

  fly(first: boolean, img?: HTMLImageElement) {
    const w = window.innerWidth, h = window.innerHeight;
    const f = planFlight(Math.random, w, h);
    const el = img ?? document.createElement('img');
    el.src = `/art/${f.art === 'blossom' ? 'blossom-turn' : f.art}.webp`;
    el.alt = '';
    el.decoding = 'async';
    el.className = 'petal';
    el.setAttribute('data-petal', '');
    el.width = Math.round(f.size);
    if (!img) this.layer.appendChild(el);
    const a = el.animate(framesFor(f, h), { duration: f.duration, easing: 'linear', fill: 'both', iterations: 1 });
    if (first) a.currentTime = f.delay;
    if (!this.running) a.pause();
    this.anims.add(a);
    a.onfinish = () => { this.anims.delete(a); if (this.base !== 'reduced') this.fly(false, el); };
    a.oncancel = () => this.anims.delete(a);
  }
}

export function Blossoms() {
  const layer = useRef<HTMLDivElement>(null);
  const engine = useRef<Fall | null>(null);
  const [state, setState] = useState<Base>('on');

  useEffect(() => {
    if (!layer.current) return;
    const fall = new Fall(layer.current, setState);
    engine.current = fall;
    fall.mount();
    const onVisibility = () => { fall.hidden = document.visibilityState === 'hidden'; fall.apply(); };
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMedia = () => { if (media.matches) { fall.base = 'reduced'; fall.unmount(); fall.apply(); } };
    document.addEventListener('visibilitychange', onVisibility);
    media.addEventListener('change', onMedia);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      media.removeEventListener('change', onMedia);
      fall.unmount();
    };
  }, []);

  const toggle = () => {
    const fall = engine.current;
    if (!fall || fall.base === 'reduced') return;
    fall.base = fall.base === 'paused' ? 'on' : 'paused';
    try { localStorage.setItem('rm.motion', fall.base); } catch {}
    fall.apply();
  };

  return (
    <>
      <div className="blossoms" data-layer="blossoms" aria-hidden="true" ref={layer} />
      {state !== 'reduced' && (
        <button type="button" className="pause-control" data-testid="pause-flowers" aria-pressed={state === 'paused'} onClick={toggle}>
          Pause flowers
        </button>
      )}
    </>
  );
}

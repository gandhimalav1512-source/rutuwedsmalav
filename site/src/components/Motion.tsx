'use client';
import { useEffect, useState } from 'react';

// One breeze shared by the whole painting: the branch tip lifts, a blossom turns a moment
// later, a petal lets go, turns edge-on, drifts out to the margin and fades into the paper.
// Petals stay in the margins beside the text and behind every control.

type Base = 'on' | 'paused' | 'reduced';
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const PETAL_SRC = ['/art/petal-1.webp', '/art/petal-2.webp', '/art/petal-3.webp'];
const MAX_PETALS = 4;

export function setCalm(on: boolean) {
  window.dispatchEvent(new CustomEvent('rm:calm', { detail: on }));
}

class Breeze {
  base: Base = 'on';
  calm = false;
  hidden = false;
  onscreen = new Set<Element>();
  petals = new Set<Animation>();
  art = new Set<Animation>();
  timers = new Set<number>();
  irisSway: Animation | null = null;
  io: IntersectionObserver | null = null;
  constructor(public onState: (s: string) => void) {}

  get running() { return this.base === 'on' && !this.hidden; }

  mount() {
    const root = document.documentElement;
    const attr = root.getAttribute('data-motion');
    this.base = attr === 'reduced' ? 'reduced' : attr === 'paused' ? 'paused' : 'on';
    this.io = new IntersectionObserver(entries => {
      for (const e of entries) e.isIntersecting ? this.onscreen.add(e.target) : this.onscreen.delete(e.target);
      this.apply();
    });
    document.querySelectorAll('.branch, [data-art="iris"], .petals').forEach(el => this.io?.observe(el));
    this.apply();
    if (this.base !== 'reduced') this.seed();
  }

  unmount() {
    this.io?.disconnect();
    this.timers.forEach(t => clearTimeout(t));
    this.timers.clear();
    [...this.petals, ...this.art].forEach(a => a.cancel());
    this.petals.clear();
    this.art.clear();
    this.irisSway?.cancel();
  }

  state(): string {
    if (this.base !== 'on') return this.base;
    return this.calm ? 'calm' : 'on';
  }

  apply() {
    const s = this.state();
    document.documentElement.setAttribute('data-motion', s);
    this.onState(s);
    const all = [...this.petals, ...this.art, ...(this.irisSway ? [this.irisSway] : [])];
    if (!this.running) {
      all.forEach(a => a.pause());
      this.timers.forEach(t => clearTimeout(t));
      this.timers.clear();
      return;
    }
    all.forEach(a => { if (a.playState === 'paused') a.play(); });
    this.sway();
    if (!this.timers.size) this.schedule();
  }

  later(ms: number, fn: () => void) {
    const t = window.setTimeout(() => { this.timers.delete(t); fn(); }, ms);
    this.timers.add(t);
  }

  schedule() {
    if (!this.running) return;
    this.later(rand(3200, 6400), () => { if (!this.calm) this.petal(); this.schedule(); });
    this.later(rand(7000, 11000), () => { if (!this.calm) this.gust(); });
  }

  // Two petals are already on their way down when the page opens; sometimes there are none.
  seed() {
    this.petal({ progress: rand(0.25, 0.4), side: 'left' });
    this.petal({ progress: rand(0.12, 0.22), side: 'right' });
  }

  gust() {
    const branch = document.querySelector<HTMLElement>('.branch');
    const bloom = document.querySelector<HTMLElement>('.branch-blossom');
    if (!branch || !this.onscreen.has(branch)) { this.later(rand(8000, 12000), () => this.gust()); return; }
    const lift = branch.animate(
      [{ transform: 'rotate(0deg)' }, { transform: 'rotate(-0.8deg)', offset: 0.4 }, { transform: 'rotate(0.25deg)', offset: 0.75 }, { transform: 'rotate(0deg)' }],
      { duration: 3600, easing: 'ease-in-out' },
    );
    this.track(this.art, lift);
    if (bloom) {
      const turn = bloom.animate(
        [{ transform: 'rotate(0deg)' }, { transform: 'rotate(5deg) scaleX(0.94)', offset: 0.45 }, { transform: 'rotate(-1.5deg)', offset: 0.8 }, { transform: 'rotate(0deg)' }],
        { duration: 3000, delay: 260, easing: 'ease-in-out' },
      );
      this.track(this.art, turn);
      this.later(900, () => this.petal({ from: bloom }));
    }
    this.later(rand(9000, 15000), () => { if (!this.calm) this.gust(); });
  }

  sway() {
    const iris = document.querySelector<HTMLElement>('[data-art="iris"]');
    if (!iris) return;
    const visible = this.onscreen.has(iris);
    if (visible && !this.irisSway) {
      this.irisSway = iris.animate([{ transform: 'rotate(-1.5deg)' }, { transform: 'rotate(1.5deg)' }], {
        duration: 9000, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out',
      });
    } else if (!visible && this.irisSway) this.irisSway.pause();
    else if (visible && this.irisSway?.playState === 'paused') this.irisSway.play();
  }

  track(set: Set<Animation>, a: Animation) {
    set.add(a);
    a.onfinish = () => set.delete(a);
    a.oncancel = () => set.delete(a);
  }

  // A petal path: out of the branch above the names, then down one margin with a gentle,
  // shared sway, turning edge-on now and then, fading where the paper ends.
  petal(o: { progress?: number; side?: 'left' | 'right'; from?: HTMLElement } = {}) {
    const layer = document.querySelector<HTMLElement>('.petals');
    const column = document.querySelector<HTMLElement>('.column');
    const names = document.querySelector<HTMLElement>('.names');
    const branch = document.querySelector<HTMLElement>('.branch');
    if (!layer || !column || !names || !branch || this.petals.size >= MAX_PETALS || !this.running) return;
    if (!this.onscreen.has(layer)) return;
    const L = layer.getBoundingClientRect();
    const C = column.getBoundingClientRect();
    const N = names.getBoundingClientRect();
    const B = (o.from ?? branch).getBoundingClientRect();
    const blossom = Math.random() < 0.16;
    const size = (blossom ? 22 : 16) * (L.width > 900 ? 1.25 : 1);
    // A turning image sweeps a circle as wide as its diagonal, centred on the image,
    // so keep that whole circle out of the text column (the blossom is 1.5x taller than wide).
    const tall = size * (blossom ? 1.5 : 1.05);
    const diag = Math.hypot(size, tall);
    const out = (diag - size) / 2;
    const span = (size + diag) / 2;
    const gutters = {
      left: [4 + out, C.left - L.left - span - 4],
      right: [C.right - L.left + 4 + out, L.width - span - 4],
    } as const;
    const side = o.side ?? (Math.random() < 0.55 ? 'left' : 'right');
    const [g0, g1] = gutters[side];
    if (g1 - g0 < 2) return;
    const gx = (g0 + g1) / 2;
    const swayAmp = Math.min(28, (g1 - g0) / 2);
    const x0 = Math.min(Math.max(B.left - L.left + rand(0.1, 0.9) * B.width, 0), L.width - span);
    const quiet = N.top - L.top - (tall + diag) / 2 - 8;
    const y0 = Math.min(B.top - L.top + rand(0.2, 0.8) * B.height, quiet - 30);
    const yEnd = L.height - size;
    const img = document.createElement('img');
    img.src = blossom ? '/art/blossom-turn.webp' : PETAL_SRC[Math.floor(Math.random() * PETAL_SRC.length)];
    img.alt = '';
    img.className = 'petal';
    img.setAttribute('data-petal', '');
    img.width = Math.round(size);
    layer.appendChild(img);
    const split = 0.2;
    const steps = 16, waves = rand(1.2, 2.2), phase = rand(0, Math.PI * 2), flips = rand(1.5, 3), r0 = rand(-40, 40), spin = rand(-160, 160);
    const frames: Keyframe[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      let x: number, y: number;
      if (t <= split) {
        const u = t / split;
        x = x0 + (gx - x0) * (1 - (1 - u) * (1 - u));
        y = y0 + (quiet - y0) * u;
      } else {
        const u = (t - split) / (1 - split);
        x = gx + swayAmp * Math.sin(u * Math.PI * 2 * waves + phase) * (side === 'left' ? 1 : -1);
        y = quiet + (yEnd - quiet) * (0.7 * u + 0.3 * u * u);
      }
      const sx = 0.2 + 0.8 * Math.abs(Math.cos(t * Math.PI * flips));
      const light = t > 0.42 && t < 0.62 ? 0.6 : 1;
      const opacity = t < 0.04 ? t / 0.04 : t > 0.86 ? Math.max(0, (1 - t) / 0.14) : light;
      frames.push({ offset: t, transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(r0 + spin * t).toFixed(1)}deg) scaleX(${sx.toFixed(2)})`, opacity });
    }
    const a = img.animate(frames, { duration: rand(10000, 22000), easing: 'linear', fill: 'both' });
    if (o.progress) a.currentTime = (a.effect?.getTiming().duration as number) * o.progress;
    this.track(this.petals, a);
    const remove = () => img.remove();
    a.addEventListener('finish', remove);
    a.addEventListener('cancel', remove);
  }
}

export function Motion() {
  const [paused, setPaused] = useState(false);
  const [engine] = useState(() => (typeof window === 'undefined' ? null : new Breeze(s => setPaused(s === 'paused'))));

  useEffect(() => {
    if (!engine) return;
    engine.mount();
    const onCalm = (e: Event) => { engine.calm = Boolean((e as CustomEvent).detail); engine.apply(); };
    const onVisibility = () => { engine.hidden = document.visibilityState === 'hidden'; engine.apply(); };
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMedia = () => { if (media.matches) { engine.base = 'reduced'; engine.unmount(); engine.apply(); } };
    window.addEventListener('rm:calm', onCalm);
    document.addEventListener('visibilitychange', onVisibility);
    media.addEventListener('change', onMedia);
    return () => {
      window.removeEventListener('rm:calm', onCalm);
      document.removeEventListener('visibilitychange', onVisibility);
      media.removeEventListener('change', onMedia);
      engine.unmount();
    };
  }, [engine]);

  const toggle = () => {
    if (!engine || engine.base === 'reduced') return;
    engine.base = engine.base === 'paused' ? 'on' : 'paused';
    try { localStorage.setItem('rm.motion', engine.base); } catch {}
    engine.apply();
    if (engine.base === 'on' && !engine.petals.size) engine.seed();
  };

  return (
    <button type="button" className="pause-control" data-testid="pause-flowers" aria-pressed={paused} onClick={toggle}>
      Pause flowers
    </button>
  );
}

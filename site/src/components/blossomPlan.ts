// Plans one petal's fall. Pure, so the shape of the breeze can be tested without a browser.

export type Flight = {
  art: 'blossom' | 'petal-1' | 'petal-2' | 'petal-3';
  x0: number; // start, px from the left
  x1: number; // end, px from the left
  sway: number; // side-to-side amplitude, px
  waves: number; // how many sways on the way down
  phase: number;
  delay: number; // ms already flown when the page opens (staggers the first round)
  duration: number; // ms, 10–22 s
  rotate: number; // starting angle, deg
  spin: number; // total turn on the way down, deg
  flutter: number; // how often it turns edge-on
  size: number; // px
  depth: number; // 0 near … 1 far
  peak: number; // highest opacity
};

const PETALS = ['petal-1', 'petal-2', 'petal-3'] as const;

// About 16 on a phone, more on wide screens (capped at 1.6x).
export function densityFor(width: number): number {
  return Math.round(16 * Math.min(1.6, width / 390));
}

export function planFlight(rand: () => number, width: number, _height: number): Flight {
  const r = (a: number, b: number) => a + rand() * (b - a);
  const depth = rand();
  const blossom = rand() < 1 / 6;
  const duration = Math.round(r(10000, 22000) * (0.85 + depth * 0.15));
  // The breeze mostly carries petals one way, with a few eddies drifting back.
  const dir = rand() < 0.75 ? 1 : -1;
  const x0 = r(-0.08, 1.02) * width;
  const x1 = x0 + dir * r(0.08, 0.3) * width;
  const near = 1 - depth;
  return {
    art: blossom ? 'blossom' : PETALS[Math.floor(rand() * PETALS.length)],
    x0, x1,
    sway: r(14, 42) * (0.6 + near * 0.4),
    waves: r(1.2, 2.6),
    phase: r(0, Math.PI * 2),
    delay: Math.round(rand() * duration),
    duration: Math.min(22000, Math.max(10000, duration)),
    rotate: r(-60, 60),
    spin: r(-220, 220),
    flutter: r(1.5, 3.5),
    size: (blossom ? r(28, 42) : r(15, 27)) * (0.7 + near * 0.45),
    depth,
    peak: 0.55 + near * 0.4,
  };
}

// Keyframes for one flight: transform and opacity only.
export function framesFor(f: Flight, height: number): Keyframe[] {
  const steps = 14;
  const frames: Keyframe[] = [];
  const y0 = -0.08 * height - f.size, y1 = 1.04 * height;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = f.x0 + (f.x1 - f.x0) * t + f.sway * Math.sin(t * Math.PI * 2 * f.waves + f.phase);
    const y = y0 + (y1 - y0) * (0.85 * t + 0.15 * t * t);
    const sx = 0.25 + 0.75 * Math.abs(Math.cos(t * Math.PI * f.flutter));
    const opacity = (t < 0.06 ? t / 0.06 : t > 0.9 ? (1 - t) / 0.1 : 1) * f.peak;
    frames.push({ offset: t, transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${(f.rotate + f.spin * t).toFixed(1)}deg) scaleX(${sx.toFixed(2)})`, opacity: Number(opacity.toFixed(3)) });
  }
  return frames;
}

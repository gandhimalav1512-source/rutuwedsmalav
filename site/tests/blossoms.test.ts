import { describe, it, expect } from 'vitest';
import { planFlight, densityFor } from '@/components/blossomPlan';

// A small seeded generator so the test is repeatable.
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('blossom flights', () => {
  const rand = seeded(42);
  const flights = Array.from({ length: 500 }, () => planFlight(rand, 390, 844));

  it('each descent lasts 10 to 22 seconds and they start staggered, never in step', () => {
    for (const f of flights) {
      expect(f.duration).toBeGreaterThanOrEqual(10000);
      expect(f.duration).toBeLessThanOrEqual(22000);
      expect(f.delay).toBeGreaterThanOrEqual(0);
      expect(f.delay).toBeLessThanOrEqual(f.duration);
    }
    expect(new Set(flights.map(f => Math.round(f.delay / 100))).size).toBeGreaterThanOrEqual(20);
  });

  it('about one in six is a whole blossom, the rest are petals', () => {
    const share = flights.filter(f => f.art === 'blossom').length / flights.length;
    expect(share).toBeGreaterThan(0.1);
    expect(share).toBeLessThan(0.25);
  });

  it('drifts both ways on the breeze', () => {
    expect(flights.some(f => f.x1 > f.x0)).toBe(true);
    expect(flights.some(f => f.x1 < f.x0)).toBe(true);
  });

  it('scales the number of petals with the screen, about 16 on a phone', () => {
    expect(densityFor(390)).toBe(16);
    expect(densityFor(1440)).toBe(Math.round(16 * 1.6));
    expect(densityFor(320)).toBeLessThan(16);
  });
});

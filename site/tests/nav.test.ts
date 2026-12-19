import { describe, it, expect } from 'vitest';
import { navTarget } from '@/app/i/navTarget';

describe('bottom bar targets', () => {
  it('sends "Venue" to the function cards when no venue is known yet, so the button is never dead', () => {
    expect(navTarget('venues', new Set(['home', 'story', 'events', 'venues']))).toBe('venues');
    expect(navTarget('venues', new Set(['home', 'story', 'events']))).toBe('events');
    expect(navTarget('story', new Set(['home', 'story', 'events']))).toBe('story');
    expect(navTarget('home', new Set())).toBe('home');
  });
});

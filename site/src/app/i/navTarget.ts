// Where a bottom-bar button scrolls to. A full guest whose only function has no venue yet has
// no Venue section, so "Venue" goes to the function cards (which say "Venue to be announced").
export function navTarget(key: string, present: Set<string>): string {
  if (key === 'home' || present.has(key)) return key;
  return 'events';
}

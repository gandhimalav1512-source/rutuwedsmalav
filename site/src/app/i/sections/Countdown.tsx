'use client';
import { useEffect, useState } from 'react';

const UNITS = [
  { key: 'days', label: 'Days', ms: 86_400_000 },
  { key: 'hours', label: 'Hours', ms: 3_600_000 },
  { key: 'minutes', label: 'Minutes', ms: 60_000 },
  { key: 'seconds', label: 'Seconds', ms: 1000 },
] as const;

function split(left: number) {
  let rest = Math.max(0, left);
  return UNITS.map(u => {
    const n = Math.floor(rest / u.ms);
    rest -= n * u.ms;
    return { ...u, n };
  });
}

// Counts to this guest's next function. The server sends no target once they have all begun.
export function Countdown({ to }: { to: string | null }) {
  const target = to ? Date.parse(to) : NaN;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (Number.isNaN(target)) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [target]);
  if (Number.isNaN(target) || target - now <= 0) return null;
  return (
    <section className="band" data-testid="countdown" aria-labelledby="countdown-h">
      <p className="eyebrow eyebrow-band" id="countdown-h">Until we see you</p>
      <div className="units" role="timer" aria-live="off">
        {split(target - now).map(u => (
          <div className="unit" key={u.key} data-unit={u.key}>
            <span className="unit-n">{String(u.n).padStart(2, '0')}</span>
            <span className="unit-l">{u.label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

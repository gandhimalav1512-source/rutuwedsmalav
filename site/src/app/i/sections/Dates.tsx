import type { FullContent } from '@/lib/types';

export function Dates({ full }: { full: FullContent }) {
  return (
    <section className="section dates" data-testid="dates" aria-labelledby="dates-h">
      <header className="section-head reveal">
        <p className="eyebrow">The dates</p>
        <h2 className="heading" id="dates-h">Ahmedabad, this February.</h2>
      </header>
      <div className="dates-frame reveal">
        <p className="dates-n">{full.days.join(' · ')}</p>
        <p className="dates-month">{full.month}</p>
      </div>
    </section>
  );
}

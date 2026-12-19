import type { VisitPlan } from '@/lib/types';

// Only guests coming from outside Ahmedabad receive a plan; it never overlaps their functions.
export function Visit({ plan }: { plan: VisitPlan }) {
  return (
    <section className="section visit" data-testid="visit" aria-labelledby="visit-h">
      <header className="section-head reveal">
        <p className="eyebrow">Travelling in</p>
        <h2 className="heading" id="visit-h">Your days in Ahmedabad.</h2>
      </header>
      <div className="visit-days">
        {plan.days.map(d => (
          <article className="card visit-day" data-testid="visit-day" key={d.date}>
            <p className="visit-date" data-role="day">{d.label}</p>
            {d.anchors.length
              ? d.anchors.map(a => <p className="visit-anchor" data-role="anchor" key={a}>{a}</p>)
              : <p className="visit-anchor" data-role="anchor">A free day between celebrations</p>}
            {d.places.length > 0 && (
              <ul className="visit-places">
                {d.places.map(p => (
                  <li className="visit-place" data-testid="visit-place" data-slot={p.slot} key={p.name}>
                    <p className="eyebrow visit-slot">{p.slot}</p>
                    <h3 className="visit-name">{p.name}</h3>
                    <p className="visit-area">{p.area}</p>
                    <p className="visit-text">{p.text}</p>
                    <a className="text-link" data-testid="visit-maps" href={p.maps} target="_blank" rel="noopener noreferrer">Open in Google Maps</a>
                  </li>
                ))}
              </ul>
            )}
          </article>
        ))}
      </div>
      <p className="small-print reveal">Check timings on Google Maps before you go.</p>
    </section>
  );
}

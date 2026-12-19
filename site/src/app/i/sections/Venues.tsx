import type { VenueCard } from '@/lib/types';

export function Venues({ venues }: { venues: VenueCard[] }) {
  if (!venues.length) return null;
  return (
    <section className="section venues" id="venues" data-testid="venues" data-nav="venues" aria-labelledby="venues-h">
      <header className="section-head reveal">
        <p className="eyebrow">{venues.length === 1 ? 'The venue' : 'The venues'}</p>
        <h2 className="heading" id="venues-h">Where to find us.</h2>
      </header>
      <div className="venue-list">
        {venues.map(v => (
          <article className="card venue-card" data-testid="venue-card" key={v.name}>
            <p className="eyebrow venue-for">{v.events.join(' · ')}</p>
            <h3 className="venue-title">{v.name}</h3>
            <p className="venue-address" data-role="address">{v.address}{!v.confirmed && <span className="pending"> (to be confirmed)</span>}</p>
            <a className="btn" data-testid="venue-maps" href={v.maps} target="_blank" rel="noopener noreferrer">Open in Google Maps</a>
          </article>
        ))}
      </div>
    </section>
  );
}

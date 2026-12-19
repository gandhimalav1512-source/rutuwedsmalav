import type { EventDetail, TodayCard } from '@/lib/types';
import { Sprig } from '@/components/Art';

const COUNT = ['One', 'Two', 'Three', 'Four'];

function heading(n: number) {
  if (n === 1) return 'One evening to dress up for.';
  return `${COUNT[n - 1] ?? n} reasons to dress up.`;
}

const NEW_TAB = { target: '_blank', rel: 'noopener noreferrer' } as const;

function Today({ t }: { t: TodayCard }) {
  return (
    <div className="card today">
      <p className="eyebrow">{t.state === 'now' ? 'Happening now' : 'Next'}</p>
      <p className="today-name">{t.name}</p>
      <p className="today-time" data-role="time">{t.timeLine}</p>
      {t.directions && <a className="btn btn-main" href={t.directions} {...NEW_TAB}>Directions</a>}
    </div>
  );
}

export function Events({ events, today }: { events: EventDetail[]; today: TodayCard | null }) {
  return (
    <section className="section events" id="events" data-testid="events" data-nav="events" aria-labelledby="events-h">
      <header className="section-head reveal">
        <p className="eyebrow">The celebrations</p>
        <h2 className="heading" id="events-h">{heading(events.length)}</h2>
      </header>
      {today && <Today t={today} />}
      <ol className="event-list">
        {events.map((e, i) => (
          <li key={e.code}>
            <article className="card event-card" data-testid="event-card" aria-labelledby={`ev-${e.code}`}>
              <Sprig className={`event-sprig turn-${i % 3}`} />
              <p className="event-no">{String(i + 1).padStart(2, '0')}</p>
              <p className="event-day" data-role="day">{e.dateLine}</p>
              <h3 className="event-name" id={`ev-${e.code}`}>{e.name}</h3>
              <p className="event-time" data-role="time">{e.timeLine}</p>
              {e.changed && <p className="changed"><strong>Updated {e.changed.at}:</strong> {e.changed.text}</p>}
              <div className="event-venue" data-role="venue">
                {e.venue ? (
                  <>
                    <p className="venue-name">{e.venue.name}</p>
                    <p className="venue-address" data-role="address">{e.venue.address}{!e.venue.confirmed && <span className="pending"> (to be confirmed)</span>}</p>
                  </>
                ) : (
                  <p className="venue-name">Venue to be announced</p>
                )}
              </div>
              {e.about && <p className="event-about">{e.about}</p>}
              <div className="event-actions">
                <a className="btn btn-main" data-testid="event-calendar" href={e.calendar.ics}>Apple Calendar</a>
                <a className="btn" data-testid="event-google" href={e.calendar.google} {...NEW_TAB}>Google Calendar</a>
                {e.venue && <a className="btn" data-testid="event-directions" href={e.venue.directions} {...NEW_TAB}>Directions</a>}
              </div>
            </article>
          </li>
        ))}
      </ol>
      <p className="small-print reveal">Calendar copies do not update themselves. If anything changes, this invitation will show it.</p>
    </section>
  );
}

'use client';
import { useState } from 'react';
import type { EventDetail } from '@/lib/types';
import { IrisStudy } from '@/components/Art';
import { Arrow } from './Arrow';

// One function in a calm, readable view: everything needed to arrive, nothing else.
export function EventView({ e, onBack }: { e: EventDetail; onBack: () => void }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    if (!e.venue) return;
    try {
      await navigator.clipboard.writeText(`${e.venue.name}, ${e.venue.address}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {}
  };
  return (
    <article className="detail" data-testid="event-detail" aria-labelledby="detail-title">
      <button type="button" className="back" onClick={onBack}>
        <Arrow back /> Back to the invitation
      </button>
      <h2 id="detail-title" className="detail-name">{e.name}</h2>
      {e.changed && (
        <p className="changed"><strong>Updated {e.changed.at}:</strong> {e.changed.text}</p>
      )}
      <dl className="facts">
        <div><dt>Date</dt><dd data-role="date">{e.dateLine}</dd></div>
        <div><dt>Time</dt><dd data-role="time">{e.timeLine}</dd></div>
        {e.venue ? (
          <>
            <div><dt>Venue</dt><dd>{e.venue.name}</dd></div>
            <div>
              <dt>Address</dt>
              <dd data-role="address">{e.venue.address}{!e.venue.confirmed && <span className="pending"> (to be confirmed)</span>}</dd>
            </div>
          </>
        ) : (
          <div><dt>Venue</dt><dd>To be announced</dd></div>
        )}
      </dl>
      {e.about && <p className="about">{e.about}</p>}
      <div className="actions">
        {e.venue && <a className="btn btn-main" href={e.venue.directions} target="_blank" rel="noopener noreferrer">Directions</a>}
        {e.venue && <button type="button" className="btn" onClick={copy}>{copied ? 'Address copied' : 'Copy address'}</button>}
        <a className="btn" href={e.calendar.ics} download>Add to calendar</a>
        <a className="btn" href={e.calendar.google} target="_blank" rel="noopener noreferrer">Google Calendar</a>
      </div>
      <p className="small-print">Calendar copies do not update themselves. If anything changes, this invitation will show it.</p>
      <IrisStudy className="iris-detail" />
    </article>
  );
}

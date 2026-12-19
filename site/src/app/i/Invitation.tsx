'use client';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { InvitationView } from '@/lib/types';
import { initialState, newLink, revalidate, settle, type InviteState, type Outcome } from './controller';
import { EventView } from './EventView';
import { Arrow } from './Arrow';
import { Names, finishNames } from '@/components/Names';
import { setCalm } from '@/components/Motion';

declare global {
  interface Window { __rmFragment?: string }
}

// Kept only in memory for this tab, so Back from another section shows the same view at once.
const memory: { view: InvitationView | null; scroll: number } = { view: null, scroll: 0 };

async function post(url: string, body: object): Promise<Outcome> {
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      credentials: 'same-origin',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
    });
    if (r.status === 429) return { ok: false, reason: 'slow-down' };
    if (!r.ok) return { ok: false, reason: 'invalid' };
    return (await r.json()) as Outcome;
  } catch {
    return 'offline';
  }
}

// Practical text appears only once its fonts are ready, so nothing reflows under a finger.
const fontsReady = () =>
  Promise.race([
    Promise.all([
      document.fonts.load('400 18px "Source Sans 3"'),
      document.fonts.load('600 18px "Source Sans 3"'),
      document.fonts.load('600 24px "Cormorant Garamond"'),
    ]),
    new Promise(r => setTimeout(r, 1000)),
  ]).catch(() => {});

export function Invitation() {
  const [st, setSt] = useState<InviteState>(() => initialState(memory.view));
  const ref = useRef(st);
  const secret = useRef<string | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const detailRef = useRef<string | null>(null);
  detailRef.current = detail;

  const commit = useCallback((next: InviteState, sync = false) => {
    ref.current = next;
    memory.view = next.phase === 'ready' ? next.view : null;
    if (sync) flushSync(() => setSt(next));
    else setSt(next);
  }, []);

  // Forget the previous party first, synchronously, then exchange the new link.
  const clearParty = useCallback(() => {
    memory.scroll = 0;
    flushSync(() => setDetail(null));
    commit(newLink(ref.current), true);
  }, [commit]);

  const exchange = useCallback(async () => {
    const next = newLink(ref.current);
    commit(next, true);
    const r = await post('/api/session', { secret: secret.current });
    if (r !== 'offline' && r.ok) await fontsReady();
    const settled = settle(ref.current, next.seq, r);
    if (settled !== ref.current && r !== 'offline') secret.current = null;
    commit(settled);
  }, [commit]);

  const recheck = useCallback(async () => {
    const next = revalidate(ref.current);
    commit(next);
    const r = await post('/api/view', {});
    if (r !== 'offline' && r.ok) await fontsReady();
    commit(settle(ref.current, next.seq, r));
  }, [commit]);

  const takeFragment = useCallback((hash: string) => {
    const value = hash.replace(/^#/, '');
    history.replaceState(history.state, '', '/i');
    if (!value) return;
    clearParty();
    secret.current = value;
    exchange();
  }, [clearParty, exchange]);

  useEffect(() => {
    const first = window.__rmFragment;
    delete window.__rmFragment;
    if (first) { secret.current = first; clearParty(); exchange(); }
    else if (location.hash.length > 1) takeFragment(location.hash);
    else recheck();

    const onHash = () => { if (location.hash.length > 1) takeFragment(location.hash); };
    const onPop = (e: PopStateEvent) => {
      if (location.hash.length > 1) return takeFragment(location.hash);
      const code = (e.state as { rm?: string; code?: string } | null)?.rm === 'detail' ? (e.state as { code: string }).code : null;
      setDetail(code);
      setCalm(Boolean(code));
      if (!code) requestAnimationFrame(() => window.scrollTo(0, memory.scroll));
    };
    // Navigation API (where available) lets us clear the old party before a new link's URL commits.
    type Nav = { addEventListener: (t: string, f: (e: { destination: { url: string }; navigationType: string }) => void) => void; removeEventListener: (t: string, f: unknown) => void };
    const nav = (window as unknown as { navigation?: Nav }).navigation;
    const onNavigate = (e: { destination: { url: string }; navigationType: string }) => {
      try {
        const u = new URL(e.destination.url);
        if (u.pathname === '/i' && u.hash.length > 1 && e.navigationType !== 'traverse') clearParty();
      } catch {}
    };
    // An older tab asks the server again whenever it comes back into view, so it never keeps
    // showing a party after another link was opened on this device, or after a link was
    // revoked or a session expired. Never while a new link is still being exchanged.
    const again = () => { if (ref.current.pending !== 'secret') recheck(); };
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) again(); };
    const onVisible = () => { if (document.visibilityState === 'visible') again(); };
    window.addEventListener('hashchange', onHash);
    window.addEventListener('popstate', onPop);
    window.addEventListener('pageshow', onShow);
    document.addEventListener('visibilitychange', onVisible);
    nav?.addEventListener('navigate', onNavigate);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('pageshow', onShow);
      document.removeEventListener('visibilitychange', onVisible);
      nav?.removeEventListener('navigate', onNavigate);
      setCalm(false);
    };
  }, [clearParty, exchange, recheck, takeFragment]);

  // Preserve the reading position for browser Back from another section.
  useLayoutEffect(() => {
    if (memory.view && memory.scroll) {
      const y = memory.scroll;
      window.scrollTo(0, y);
      requestAnimationFrame(() => window.scrollTo(0, y));
      setTimeout(() => { if (Math.abs(window.scrollY - y) > 4 && !detailRef.current) window.scrollTo(0, y); }, 80);
    }
    // The router scrolls the next page to the top before this view unmounts, so stop
    // recording as soon as a link away from the invitation is followed.
    let leaving = false;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (a && new URL(a.href, location.href).pathname !== '/i') leaving = true;
    };
    const onScroll = () => {
      if (!leaving && !detailRef.current && location.pathname === '/i') memory.scroll = window.scrollY;
    };
    document.addEventListener('click', onClick, true);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const open = (code: string) => {
    finishNames();
    memory.scroll = window.scrollY;
    history.pushState({ rm: 'detail', code }, '', '/i');
    setDetail(code);
    setCalm(true);
    window.scrollTo(0, 0);
  };
  const back = () => history.back();

  const view = st.phase === 'ready' ? st.view : null;
  const event = view && detail ? view.events.find(e => e.code === detail) : null;

  return (
    <div className="column">
      <Names />
      <div className="party" aria-live="polite">
        {view && event && <EventView e={event} onBack={back} />}
        {view && !event && <Overview view={view} onOpen={open} />}
        {st.phase === 'invalid' && <Gentle kind="invalid" />}
        {st.phase === 'none' && <Gentle kind="none" />}
        {st.phase === 'slow' && <Gentle kind="slow" />}
        {st.phase === 'offline' && (
          <div className="gentle" data-testid="invalid-offline">
            <p>We could not reach the invitation just now. Your connection may have dropped.</p>
            <button type="button" className="btn btn-main" data-testid="retry" onClick={() => (secret.current ? exchange() : recheck())}>Try again</button>
          </div>
        )}
      </div>
    </div>
  );
}

function Overview({ view, onOpen }: { view: InvitationView; onOpen: (code: string) => void }) {
  const only = view.single ? view.events[0] : null;
  return (
    <div className="overview">
      <p className="salutation" data-testid="salutation">{view.salutation}</p>
      <p className="welcome" data-testid="welcome">{view.welcome}</p>
      {view.note && <p className="note">{view.note}</p>}
      <p className="when-where" data-testid="when-where" data-role="date">{view.whenWhere}</p>
      {view.today && (
        <div className="today">
          <p className="today-label">{view.today.state === 'now' ? 'Happening now' : 'Next'}</p>
          <p className="today-name">{view.today.name}</p>
          <p data-role="time">{view.today.timeLine}</p>
          {view.today.directions && <a className="btn btn-main" href={view.today.directions} target="_blank" rel="noopener noreferrer">Directions</a>}
        </div>
      )}
      {only ? (
        <section className="single" aria-label={only.name}>
          <p className="single-name">{only.name}</p>
          <p className="single-when" data-role="time">{only.when}</p>
          <button type="button" className="btn btn-main single-action" data-testid="single-event-action" onClick={() => onOpen(only.code)}>
            {view.single}
          </button>
        </section>
      ) : (
        <ol className="events">
          {view.events.map(e => (
            <li key={e.code} className="event-row" data-testid="event-row">
              <button type="button" className="event-action" data-testid="event-action" onClick={() => onOpen(e.code)}>
                <span className="event-name">{e.name}</span>
                <span className="event-when" data-role="time">{e.when}</span>
                <Arrow />
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function Gentle({ kind }: { kind: 'invalid' | 'none' | 'slow' }) {
  const text = {
    invalid: 'This invitation link is no longer active, or it was copied only in part.',
    none: 'Please open the personal invitation we sent you.',
    slow: 'Too many links were tried from this connection. Please wait a few minutes and open your link again.',
  }[kind];
  return (
    <div className="gentle" data-testid="invalid-link">
      <p>{text}</p>
      <p>If it keeps happening, message Rutu or Malav and we will send you a fresh link.</p>
    </div>
  );
}

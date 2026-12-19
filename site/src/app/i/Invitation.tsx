'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { InvitationView } from '@/lib/types';
import { initialState, newLink, revalidate, settle, type InviteState, type Outcome } from './controller';
import { Names, finishNames } from '@/components/Names';
import { CherryWash, Branch, TwigAcross } from '@/components/Art';
import { Address, OpenOn } from './sections/Hero';
import { Dates } from './sections/Dates';
import { Countdown } from './sections/Countdown';
import { Story } from './sections/Story';
import { Events } from './sections/Events';
import { Venues } from './sections/Venues';
import { SaveImage } from './sections/SaveImage';
import { SignOff } from './sections/SignOff';
import { Guide } from './sections/Guide';
import { Visit } from './sections/Visit';
import { BottomBar } from './sections/BottomBar';

declare global {
  interface Window { __rmFragment?: string }
}

// Kept only in memory for this tab, so a return to the page shows the same view at once.
const memory: { view: InvitationView | null } = { view: null };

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

// Section headings fade up once as they arrive. Nothing that holds an action waits for this.
function useReveal(key: unknown) {
  useEffect(() => {
    if (!key || document.documentElement.getAttribute('data-motion') === 'reduced') return;
    const io = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }, { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.reveal:not(.is-in)').forEach(el => io.observe(el));
    return () => io.disconnect();
  }, [key]);
}

export function Invitation({ sample }: { sample: boolean }) {
  const [st, setSt] = useState<InviteState>(() => initialState(memory.view));
  const ref = useRef(st);
  const secret = useRef<string | null>(null);

  const commit = useCallback((next: InviteState, sync = false) => {
    ref.current = next;
    memory.view = next.phase === 'ready' ? next.view : null;
    if (sync) flushSync(() => setSt(next));
    else setSt(next);
  }, []);

  // Forget the previous party first, synchronously, then exchange the new link.
  const clearParty = useCallback(() => {
    commit(newLink(ref.current), true);
    window.scrollTo(0, 0);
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
    const onPop = () => { if (location.hash.length > 1) takeFragment(location.hash); };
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
    };
  }, [clearParty, exchange, recheck, takeFragment]);

  const view = st.phase === 'ready' ? st.view : null;
  useReveal(view);

  const openOn = () => {
    finishNames();
    const next = document.querySelector('.hero + *');
    const reduced = document.documentElement.getAttribute('data-motion') === 'reduced';
    next?.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'start' });
  };

  const full = view?.experience === 'full' && view.full ? view.full : null;

  return (
    <div className={full ? 'invitation has-bar' : 'invitation'}>
      <section className="hero" data-nav="home" aria-label="Rutu & Malav">
        <CherryWash />
        <Branch />
        <TwigAcross className="hero-twig" />
        {sample && <p className="demo" data-testid="demo-banner">Sample invitation · fictional guests</p>}
        <div className="hero-inner">
          <Address view={view} />
          <Names />
          <div className="party" aria-live="polite">
            {view && <OpenOn view={view} onOpen={openOn} />}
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
      </section>
      {view && full && (
        <>
          <Dates full={full} />
          <Countdown to={full.countdownTo} />
          <Story cards={full.story} />
          <Events events={view.events} today={view.today} />
          <Venues venues={view.venues} />
          <SaveImage view={view} />
          <SignOff />
          <Guide guide={full.guide} />
          {view.visit && <Visit plan={view.visit} />}
          <BottomBar />
        </>
      )}
      {view && !full && (
        <>
          <Events events={view.events} today={view.today} />
          <Venues venues={view.venues} />
          {view.visit && <Visit plan={view.visit} />}
          <SaveImage view={view} />
          <SignOff />
        </>
      )}
    </div>
  );
}

function Gentle({ kind }: { kind: 'invalid' | 'none' | 'slow' }) {
  const text = {
    invalid: 'This invitation link is no longer active, or it was copied only in part.',
    // Usually someone forwarded the page after opening it: the address bar no longer holds the link.
    none: 'Please open the personal invitation link we sent you. A link copied from the address bar, or shared after opening, leaves out its private part.',
    slow: 'Too many links were tried from this connection. Please wait a few minutes and open your link again.',
  }[kind];
  return (
    <div className="gentle" data-testid="invalid-link">
      <p>{text}</p>
      <p>If it keeps happening, message Rutu or Malav and we will send you a fresh link.</p>
    </div>
  );
}

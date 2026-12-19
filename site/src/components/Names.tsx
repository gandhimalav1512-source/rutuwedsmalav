'use client';
import { useEffect } from 'react';

// ઋતુ અને માલવ is an unconfirmed design proof until Rutu and Malav sign it off (SO-GUJARATI).
const GUJARATI = 'ઋતુ અને માલવ';
const HOLD_MS = 1700;
const FADE_IN_MS = 420;
const CROSSFADE_MS = 800;

const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

export function finishNames() {
  window.dispatchEvent(new Event('rm:names-finish'));
}

function showEnglish(instant: boolean) {
  const root = document.documentElement;
  if (instant) root.setAttribute('data-names-instant', '');
  root.setAttribute('data-names', 'en');
  try { localStorage.setItem('rm.names-seen', '1'); } catch {}
}

export function Names() {
  useEffect(() => {
    const root = document.documentElement;
    if (root.getAttribute('data-names') === 'en') return;
    let done = false;
    const finish = () => { if (!done) { done = true; showEnglish(true); } };
    window.addEventListener('rm:names-finish', finish);
    (async () => {
      const reduced = root.getAttribute('data-motion') === 'reduced';
      // Show nothing until the Gujarati face is ready, so English never flashes first.
      await Promise.race([document.fonts.load(`500 40px "Noto Serif Gujarati"`, GUJARATI), sleep(1500)]).catch(() => {});
      if (done) return;
      root.setAttribute('data-names', 'gu');
      await sleep((reduced ? 0 : FADE_IN_MS) + HOLD_MS);
      if (done) return;
      done = true;
      showEnglish(reduced);
    })();
    return () => window.removeEventListener('rm:names-finish', finish);
  }, []);

  // One stable accessible heading; the two painted lines share one reserved space.
  return (
    <h1 className="names" data-testid="names">
      <span className="sr-only">Rutu &amp; Malav</span>
      <span className="names-gu" data-testid="names-gu" lang="gu" aria-hidden="true">{GUJARATI}</span>
      <span className="names-en" data-testid="names-en" lang="en" aria-hidden="true">Rutu <span className="amp">&amp;</span> Malav</span>
    </h1>
  );
}

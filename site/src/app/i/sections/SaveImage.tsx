'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { InvitationView } from '@/lib/types';
import { FILE_NAME, cardLines, drawCard, saveTarget, toPng } from '../saveImage';

function loadArt(src: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function render(view: InvitationView): Promise<Blob> {
  await Promise.all([
    document.fonts.load('600 112px "Cormorant Garamond"'),
    document.fonts.load('400 38px "Source Sans 3"'),
    document.fonts.load('600 28px "Source Sans 3"'),
  ]).catch(() => {});
  return toPng(drawCard(cardLines(view), await loadArt('/art/twig-cherry.webp')));
}

// Saves a picture of this invitation. Phones with a share sheet get "Save Image" straight to
// Photos; other browsers download the PNG. The picture is made before the tap where possible,
// so the share sheet still counts as a direct response to it.
export function SaveImage({ view }: { view: InvitationView }) {
  const box = useRef<HTMLElement>(null);
  const made = useRef<Promise<Blob> | null>(null);
  const [busy, setBusy] = useState(false);

  const make = useCallback(() => (made.current ??= render(view).catch(e => { made.current = null; throw e; })), [view]);

  useEffect(() => {
    made.current = null;
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); make().catch(() => {}); } }, { rootMargin: '240px' });
    io.observe(el);
    return () => io.disconnect();
  }, [make]);

  const save = async () => {
    setBusy(true);
    try {
      const blob = await make();
      const file = new File([blob], FILE_NAME, { type: 'image/png' });
      if (saveTarget(navigator, file) === 'share') {
        try { await navigator.share({ files: [file] }); return; }
        catch (e) { if ((e as DOMException)?.name === 'AbortError') return; }
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = FILE_NAME;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch {
      // Nothing to save; the button stays available to try again.
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="section keep" ref={box} aria-label="Keep a copy">
      <div className="keep-inner reveal">
        <p className="eyebrow">Keep a copy</p>
        <button type="button" className="btn btn-main" data-testid="save-image" onClick={save} aria-busy={busy || undefined}>Save as image</button>
        <p className="small-print">Saved copies do not update. Your invitation link always has the latest.</p>
      </div>
    </section>
  );
}

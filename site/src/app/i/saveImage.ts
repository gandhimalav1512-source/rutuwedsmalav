import type { InvitationView } from '@/lib/types';

// A portrait picture of one guest's invitation for their phone's photos. It is drawn from the
// view this guest already holds, so it can only ever show their own functions. It holds no link.

export type CardLines = {
  // The opening screen's three lines, in its order: guest, invitation line, names.
  heading: [salutation: string, welcome: string, names: string];
  whenWhere: string;
  events: { day: string; name: string; time: string; venue: string }[];
  footnote: string;
};

export const FILE_NAME = 'rutu-malav-invitation.png';
const W = 1080;
const H = 1350;
const C = { paper: '#FCF5E9', ink: '#302638', gold: '#86672F', iris: '#66518B' };

export function cardLines(view: InvitationView): CardLines {
  return {
    heading: [view.salutation, view.welcome, 'Rutu & Malav'],
    whenWhere: view.whenWhere,
    events: view.events.map(e => ({
      day: e.dateLine,
      name: e.name,
      time: e.timeLine,
      venue: e.venue ? e.venue.name : 'Venue to be announced',
    })),
    footnote: 'Saved copies do not update. Your invitation link always has the latest.',
  };
}

type Nav = { canShare?: (d: ShareData) => boolean; userAgent?: string; platform?: string; maxTouchPoints?: number } | null;

// iPhone and iPad share sheets offer "Save Image" straight to Photos. Android and desktop share
// sheets offer apps to send to, not a save, so everywhere else gets a PNG download.
export function saveTarget(nav: Nav, file: File): 'share' | 'download' {
  try {
    const apple = /iPhone|iPad|iPod/.test(nav?.userAgent ?? '') || (nav?.platform === 'MacIntel' && (nav?.maxTouchPoints ?? 0) > 1);
    return apple && nav?.canShare?.({ files: [file] }) ? 'share' : 'download';
  } catch {
    return 'download';
  }
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width <= max || !line) line = next;
    else { lines.push(line); line = w; }
  }
  if (line) lines.push(line);
  return lines;
}

function spaced(ctx: CanvasRenderingContext2D, px: string) {
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = px;
}

const SLOT = 196;
const FONT = {
  salutation: '400 56px "Source Sans 3", sans-serif',
  welcome: '400 36px "Source Sans 3", sans-serif',
  names: '600 124px "Cormorant Garamond", serif',
  whenWhere: '600 30px "Source Sans 3", sans-serif',
  day: '600 30px "Source Sans 3", sans-serif',
  event: '600 64px "Cormorant Garamond", serif',
  venue: '400 36px "Source Sans 3", sans-serif',
};

// Height of the picture: at least 1080x1350, taller when the greeting wraps or there are more
// functions, so the words keep their size (it is seen at about a third of its size on a phone).
export function cardHeight(p: { salutationLines: number; welcomeLines: number; whenWhereLines: number; events: number }): number {
  const top = 296 + 66 * p.salutationLines - 6 + 46 * p.welcomeLines + 92 + 58 + 42 * p.whenWhereLines + 30;
  return Math.max(H, Math.ceil(top + Math.max(1, p.events) * SLOT + 128));
}

export function drawCard(lines: CardLines, art: CanvasImageSource | null): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  let ctx = canvas.getContext('2d')!;
  const centre = W / 2;
  const max = W - 220;
  const [salutation, welcome, names] = lines.heading;

  // Measure first, then size the canvas (resizing clears it).
  ctx.font = FONT.salutation;
  const salutationLines = wrap(ctx, salutation, max);
  ctx.font = FONT.welcome;
  const welcomeLines = wrap(ctx, welcome, max);
  ctx.font = FONT.whenWhere;
  spaced(ctx, '5px');
  const whenWhereLines = wrap(ctx, lines.whenWhere.toUpperCase(), max);
  spaced(ctx, '0px');
  const h = cardHeight({ salutationLines: salutationLines.length, welcomeLines: welcomeLines.length, whenWhereLines: whenWhereLines.length, events: lines.events.length });
  canvas.height = h;
  ctx = canvas.getContext('2d')!;

  ctx.fillStyle = C.paper;
  ctx.fillRect(0, 0, W, h);

  // A double hairline frame in the muted gold.
  ctx.strokeStyle = C.gold;
  ctx.lineWidth = 2;
  ctx.strokeRect(44, 44, W - 88, h - 88);
  ctx.lineWidth = 1;
  ctx.strokeRect(58, 58, W - 116, h - 116);

  if (art) ctx.drawImage(art, 0, 20, 540, 211);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // Sizes step down by role, as on the opening screen: names, then the guest, then the lead-in.
  let y = 296;
  ctx.fillStyle = C.ink;
  ctx.font = FONT.salutation;
  for (const l of salutationLines) { ctx.fillText(l, centre, y); y += 66; }

  y -= 6;
  ctx.fillStyle = C.iris;
  ctx.font = FONT.welcome;
  for (const l of welcomeLines) { ctx.fillText(l, centre, y); y += 46; }

  y += 92;
  ctx.fillStyle = C.ink;
  ctx.font = FONT.names;
  ctx.fillText(names, centre, y);

  y += 58;
  ctx.fillStyle = C.gold;
  ctx.font = FONT.whenWhere;
  spaced(ctx, '5px');
  for (const l of whenWhereLines) { ctx.fillText(l, centre, y); y += 42; }
  spaced(ctx, '0px');
  ctx.fillRect(centre - 60, y - 6, 120, 2);

  const top = y + 30;
  lines.events.forEach((e, i) => {
    let ey = top + i * SLOT + 40;
    ctx.fillStyle = C.gold;
    ctx.font = FONT.day;
    spaced(ctx, '4px');
    ctx.fillText(wrap(ctx, `${e.day} · ${e.time}`.toUpperCase(), max)[0], centre, ey);
    spaced(ctx, '0px');
    ey += 66;
    ctx.fillStyle = C.ink;
    ctx.font = FONT.event;
    ctx.fillText(wrap(ctx, e.name, max)[0], centre, ey);
    ey += 50;
    ctx.font = FONT.venue;
    ctx.fillText(wrap(ctx, e.venue, max)[0], centre, ey);
  });

  ctx.fillStyle = C.iris;
  ctx.font = '400 26px "Source Sans 3", sans-serif';
  let fy = h - 92;
  for (const l of wrap(ctx, lines.footnote, max)) { ctx.fillText(l, centre, fy); fy += 34; }
  return canvas;
}

export function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('no image'))), 'image/png'));
}

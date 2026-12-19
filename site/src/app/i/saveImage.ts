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

type Nav = { canShare?: (d: ShareData) => boolean } | null;

// Share sheets that take files (iPhone, most Android Chrome) save straight to Photos;
// everything else gets a PNG download.
export function saveTarget(nav: Nav, file: File): 'share' | 'download' {
  try {
    return nav?.canShare?.({ files: [file] }) ? 'share' : 'download';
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

export function drawCard(lines: CardLines, art: CanvasImageSource | null): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = C.paper;
  ctx.fillRect(0, 0, W, H);

  // A double hairline frame in the muted gold.
  ctx.strokeStyle = C.gold;
  ctx.lineWidth = 2;
  ctx.strokeRect(44, 44, W - 88, H - 88);
  ctx.lineWidth = 1;
  ctx.strokeRect(58, 58, W - 116, H - 116);

  if (art) ctx.drawImage(art, 0, 20, 540, 211);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const centre = W / 2;
  const max = W - 220;
  const [salutation, welcome, names] = lines.heading;

  // Sizes step down by role, as on the opening screen: names, then the guest, then the lead-in.
  // The picture is seen at about a third of its size on a phone, so nothing goes below 26px.
  let y = 296;
  ctx.fillStyle = C.ink;
  ctx.font = '400 56px "Source Sans 3", sans-serif';
  for (const l of wrap(ctx, salutation, max)) { ctx.fillText(l, centre, y); y += 66; }

  y -= 6;
  ctx.fillStyle = C.iris;
  ctx.font = '400 36px "Source Sans 3", sans-serif';
  for (const l of wrap(ctx, welcome, max)) { ctx.fillText(l, centre, y); y += 46; }

  y += 92;
  ctx.fillStyle = C.ink;
  ctx.font = '600 124px "Cormorant Garamond", serif';
  ctx.fillText(names, centre, y);

  y += 58;
  ctx.fillStyle = C.gold;
  ctx.font = '600 30px "Source Sans 3", sans-serif';
  spaced(ctx, '5px');
  for (const l of wrap(ctx, lines.whenWhere.toUpperCase(), max)) { ctx.fillText(l, centre, y); y += 42; }
  spaced(ctx, '0px');
  ctx.fillRect(centre - 60, y - 6, 120, 2);

  // The functions share whatever room is left, so four of them still fit above the footnote.
  const top = y + 30;
  const bottom = H - 128;
  const n = Math.max(1, lines.events.length);
  const slot = Math.min(196, (bottom - top) / n);
  const s = Math.min(1, slot / 196);
  lines.events.forEach((e, i) => {
    let ey = top + i * slot + 40 * s;
    ctx.fillStyle = C.gold;
    ctx.font = `600 ${Math.round(30 * s)}px "Source Sans 3", sans-serif`;
    spaced(ctx, `${Math.round(4 * s)}px`);
    ctx.fillText(wrap(ctx, `${e.day} · ${e.time}`.toUpperCase(), max)[0], centre, ey);
    spaced(ctx, '0px');
    ey += 66 * s;
    ctx.fillStyle = C.ink;
    ctx.font = `600 ${Math.round(64 * s)}px "Cormorant Garamond", serif`;
    ctx.fillText(wrap(ctx, e.name, max)[0], centre, ey);
    ey += 50 * s;
    ctx.font = `400 ${Math.round(36 * s)}px "Source Sans 3", sans-serif`;
    ctx.fillText(wrap(ctx, e.venue, max)[0], centre, ey);
  });

  ctx.fillStyle = C.iris;
  ctx.font = '400 26px "Source Sans 3", sans-serif';
  let fy = H - 92;
  for (const l of wrap(ctx, lines.footnote, max)) { ctx.fillText(l, centre, fy); fy += 34; }
  return canvas;
}

export function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('no image'))), 'image/png'));
}

// Static rules: every check here reads files only, so it runs in well under a second.
// Each rule quotes the part of BRIEF.md it enforces.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  PALETTE_HEX, PALETTE_RGB, FONT_FAMILIES, stripComments, lineOf, tokens,
  cssBlocks, declarations, minPx, ROOT, IMAGE_EXT,
} from './lib.mjs';

const v = (line, msg) => ({ line, msg });
const isCode = f => ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'].includes(f.ext);
const isCss = f => ['.css', '.scss'].includes(f.ext);
const isMarkup = f => ['.tsx', '.jsx', '.html', '.svg'].includes(f.ext);
const each = (re, text, fn) => { for (const m of text.matchAll(re)) fn(m); };

// ---------------------------------------------------------------- subjects
const BANNED_WORDS = new Set(`heart hearts butterfly butterflies monogram monograms confetti glitter glittery
sparkle sparkles sparkly twinkle twinkles star stars starry starburst firework fireworks balloon balloons
ribbon ribbons lace doily mandala jharokha arch arches archway dome domes temple pillar pillars paisley kalash
ganesh ganesha lotus rangoli diya diyas ornament ornaments ornamental flourish flourishes filigree swirl swirls
rose roses peony peonies daisy daisies tulip tulips lily lilies orchid orchids sunflower sunflowers marigold
marigolds jasmine anemone anemones sweetpea sweetpeas hibiscus lavender bird birds snowflake snowflakes
crown unsplash stock`.split(/\s+/));

const ART_SUBJECTS = new Set('branch twig bud buds blossom blossoms petal petals iris cereus paper wash pool stem stems leaf leaves stamen stamens calyx'.split(' '));

const PICTO = /[\p{Extended_Pictographic}\u2605\u2606\u2726\u2727\u2729-\u2730\u22C6\u2661\u2665\u2763\u2764]/u;

function identifierSources(f) {
  const out = [];
  // path segments
  out.push({ line: 1, where: `file name "${f.relSite}"`, text: f.relSite });
  if (!f.text) return out;
  if (isCss(f)) {
    const { blocks, keyframes, src } = cssBlocks(f.text);
    for (const b of blocks) {
      const names = b.selector.match(/[.#][A-Za-z_][\w-]*/g) || [];
      for (const n of names) out.push({ line: lineOf(src, b.start), where: `selector ${n}`, text: n });
    }
    for (const k of keyframes) out.push({ line: lineOf(src, k.start), where: `@keyframes ${k.name}`, text: k.name });
  }
  if (isMarkup(f) || isCode(f)) {
    const re = /\b(className|class|id|data-testid|data-art|alt|src|href)\s*=\s*(?:"([^"]*)"|'([^']*)'|\{\s*["'`]([^"'`]*)["'`]\s*\})/g;
    each(re, f.text, m => out.push({ line: lineOf(f.text, m.index), where: `${m[1]}="${m[2] ?? m[3] ?? m[4]}"`, text: m[2] ?? m[3] ?? m[4] ?? '' }));
    each(/(?:from\s+|import\(\s*|require\(\s*)["']([^"']+)["']/g, f.text, m => out.push({ line: lineOf(f.text, m.index), where: `import "${m[1]}"`, text: m[1] }));
    each(/(?:keyframes|animationName)\s*[:=(]\s*["'`]([\w-]+)/g, f.text, m => out.push({ line: lineOf(f.text, m.index), where: `animation "${m[1]}"`, text: m[1] }));
  }
  return out;
}

// ---------------------------------------------------------------- rules
export const RULES = [
  {
    id: 'ART-ONLY-SUBJECTS',
    title: 'Only the cherry twig, iris and cereus (with their own branches, buds, stems and sparse leaves)',
    quote: 'These are the only decorative subjects. … No added flowers, monograms, hearts, butterflies, architecture, ornamental borders, glitter or confetti.',
    file(f) {
      const out = [];
      if (f.relSite.startsWith('node_modules')) return out;
      for (const s of identifierSources(f)) {
        const bad = tokens(s.text).filter(t => BANNED_WORDS.has(t));
        if (bad.length) out.push(v(s.line, `${s.where} names a banned subject: ${[...new Set(bad)].join(', ')}`));
      }
      if (f.text && !f.isLicence) {
        f.text.split('\n').forEach((ln, i) => {
          const m = ln.match(PICTO);
          if (m) out.push(v(i + 1, `emoji or symbol "${m[0]}" (hearts, stars, sparkles, flowers and confetti glyphs are not allowed)`));
        });
      }
      if (f.isArt) {
        const first = tokens(f.name)[0];
        if (!ART_SUBJECTS.has(first)) out.push(v(1, `art file "${f.name}" must start with one of: ${[...ART_SUBJECTS].join(', ')}`));
      }
      return out;
    },
  },
  {
    id: 'ART-NO-PHOTOS',
    title: 'No photographs unless the couple asks for them',
    quote: 'Keep the design original even without photographs. Use our photos only if we request them.',
    file(f) {
      if (f.isPublic && ['.jpg', '.jpeg', '.heic'].includes(f.ext)) return [v(1, `${f.relSite} looks like a photograph; painted layers ship as PNG, WebP or AVIF`)];
      if (f.isPublic && IMAGE_EXT.has(f.ext) && /^source[-_.]/i.test(f.name)) return [v(1, `${f.relSite}: do not ship the whole source painting underneath animated layers`)];
      return [];
    },
  },
  {
    id: 'ART-NO-STRETCH',
    title: 'Never stretch the portrait art',
    quote: 'Recompose at wide widths. Never stretch the portrait to fill a desktop or bake lettering into an image.',
    file(f) {
      const out = [];
      if (!f.text || !(isCss(f) || isMarkup(f) || isCode(f))) return out;
      each(/object-fit\s*:\s*fill|objectFit\s*:\s*["']fill|background-size\s*:\s*100%\s+100%|preserveAspectRatio\s*=\s*["']none/g, f.text,
        m => out.push(v(lineOf(f.text, m.index), `"${m[0]}" stretches artwork`)));
      return out;
    },
  },
  {
    id: 'DESIGN-PALETTE',
    title: 'Colours in code come only from the six palette colours',
    quote: 'Start with cotton paper #FCF5E9, ink #302638, cherry #E9ABAE, iris #66518B, twilight #343451 and luminous white #FFFCF4. Pale accents belong in the art.',
    file(f) {
      const out = [];
      if (!f.text || f.isArt || f.isTest || f.isLicence || f.ext === '.md' || f.ext === '.json' || f.ext === '.csv' || f.ext === '.sql') return out;
      if (!(isCss(f) || isCode(f) || isMarkup(f))) return out;
      const src = stripComments(f.text, { css: isCss(f) });
      const hexRe = isCss(f) ? /#([0-9a-fA-F]{3,8})\b/g : /["'`][^"'`\n]*?#([0-9a-fA-F]{3,8})\b/g;
      each(hexRe, src, m => {
        const h = m[1].toLowerCase();
        if (![3, 4, 6, 8].includes(h.length)) return;
        const base = h.length === 8 ? h.slice(0, 6) : h;
        if (!PALETTE_HEX.has(base)) out.push(v(lineOf(src, m.index), `#${m[1]} is not one of the six palette colours`));
      });
      each(/rgba?\(\s*(\d+)\s*[, ]\s*(\d+)\s*[, ]\s*(\d+)/g, src, m => {
        if (!PALETTE_RGB.has(`${+m[1]},${+m[2]},${+m[3]}`)) out.push(v(lineOf(src, m.index), `${m[0]}…) is not a palette colour`));
      });
      each(/\b(hsla?|hwb|lab|lch|oklab|oklch)\(/g, src, m => out.push(v(lineOf(src, m.index), `${m[1]}() colours cannot be checked against the palette; use var(--paper) etc.`)));
      if (isCss(f)) {
        const { blocks } = cssBlocks(f.text);
        const named = /\b(white|black|red|green|blue|gray|grey|pink|purple|violet|indigo|navy|gold|silver|yellow|orange|brown|beige|ivory|cream|lavender|maroon|teal|cyan|magenta)\b/i;
        for (const b of blocks) for (const d of declarations(b.body)) {
          if (/(^|-)(color|background|border|fill|stroke|outline|shadow)/.test(d.prop) && named.test(d.value) && !/url\(/.test(d.value)) {
            out.push(v(lineOf(f.text, b.start), `${d.prop}: ${d.value} uses a named colour`));
          }
        }
      }
      return out;
    },
  },
  {
    id: 'DESIGN-FONTS',
    title: 'Only Noto Serif Gujarati, Cormorant Garamond and Source Sans 3, self-hosted as WOFF2',
    quote: 'Use Noto Serif Gujarati Medium for the Gujarati names, Cormorant Garamond Semibold for English names and editorial headings, Source Sans 3 for everything practical. Self-host licensed WOFF2 files with their licences.',
    file(f) {
      const out = [];
      if (!f.text || f.isLicence || f.ext === '.md') return out;
      each(/fonts\.googleapis\.com|fonts\.gstatic\.com|next\/font\/google|use\.typekit|fonts\.bunny\.net/g, f.text,
        m => out.push(v(lineOf(f.text, m.index), `${m[0]}: fonts must be self-hosted`)));
      const allowed = new Set([...FONT_FAMILIES.map(x => x.toLowerCase()), 'serif', 'sans-serif', 'inherit']);
      const checkFamilies = (val, line) => {
        for (const raw of val.split(',')) {
          const fam = raw.trim().replace(/^["']|["']$/g, '').toLowerCase();
          if (!fam || fam.startsWith('var(')) continue;
          if (!allowed.has(fam)) out.push(v(line, `font "${raw.trim()}" is not one of the three brief fonts`));
        }
      };
      if (isCss(f)) {
        const src = stripComments(f.text, { css: true });
        each(/font-family\s*:\s*([^;}]+)/g, src, m => checkFamilies(m[1], lineOf(src, m.index)));
        each(/@font-face\s*{([^}]*)}/g, src, m => {
          const line = lineOf(src, m.index);
          const body = m[1];
          const urls = [...body.matchAll(/url\(\s*["']?([^"')]+)/g)].map(x => x[1]);
          for (const u of urls) if (!/^\/fonts\/[\w.-]+\.woff2$/.test(u)) out.push(v(line, `@font-face src ${u} must be a local /fonts/*.woff2 file`));
          const fam = (body.match(/font-family\s*:\s*["']?([^;"']+)/) || [])[1]?.trim();
          const w = (body.match(/font-weight\s*:\s*([\d ]+)/) || [])[1]?.trim();
          if (fam === 'Noto Serif Gujarati' && w !== '500') out.push(v(line, 'Noto Serif Gujarati must be the Medium (500) cut'));
          if (fam === 'Cormorant Garamond' && w !== '600') out.push(v(line, 'Cormorant Garamond must be the Semibold (600) cut'));
        });
      }
      if (isCode(f)) {
        each(/fontFamily\s*:\s*["'`]([^"'`]+)["'`]/g, f.text, m => checkFamilies(m[1], lineOf(f.text, m.index)));
      }
      return out;
    },
  },
  {
    id: 'DESIGN-MIN-SIZE',
    title: 'Nothing smaller than 16 px; body copy around 18 px',
    quote: 'Keep dates, addresses and buttons at least 16 px, body copy around 18 px.',
    file(f) {
      const out = [];
      if (!f.text) return out;
      if (isCss(f)) {
        const { blocks } = cssBlocks(f.text);
        for (const b of blocks) for (const d of declarations(b.body)) {
          if (d.prop !== 'font-size') continue;
          const px = minPx(d.value);
          if (px != null && px < 16) out.push(v(lineOf(f.text, b.start), `${b.selector} { font-size: ${d.value} } can render at ${px}px`));
          if (/^(body|html|:root|\.prose|p)$/.test(b.selector.trim()) && px != null && (px < 17 || px > 20)) out.push(v(lineOf(f.text, b.start), `body copy should be about 18px, found ${px}px`));
        }
      }
      if (isCode(f) && !f.isTest) {
        each(/fontSize\s*:\s*["']?(\d+(?:\.\d+)?)(px|rem)?["']?/g, f.text, m => {
          const px = parseFloat(m[1]) * (m[2] === 'rem' ? 16 : 1);
          if (px < 16) out.push(v(lineOf(f.text, m.index), `fontSize ${m[0]} is below 16px`));
        });
      }
      return out;
    },
  },
  {
    id: 'DESIGN-NO-GLASS-PANELS-ICONS',
    title: 'No glass effects, no stack of rounded panels, no stock icons',
    quote: 'Avoid a stack of rounded panels, glass effects, stock icons and generic wedding slogans.',
    file(f) {
      const out = [];
      if (!f.text) return out;
      each(/backdrop-filter|backdropFilter/g, f.text, m => out.push(v(lineOf(f.text, m.index), 'backdrop-filter makes a glass effect')));
      each(/(?:from\s+|import\(\s*)["'](lucide-react|react-icons[^"']*|@heroicons\/[^"']*|@fortawesome\/[^"']*|font-awesome[^"']*|@mui\/icons-material[^"']*|@tabler\/icons[^"']*|feather-icons|bootstrap-icons[^"']*|@phosphor-icons\/[^"']*|@radix-ui\/react-icons|ionicons)["']/g, f.text,
        m => out.push(v(lineOf(f.text, m.index), `stock icon library ${m[1]}`)));
      each(/\b(material-icons|material-symbols|fa-[a-z-]+)\b/g, f.text, m => out.push(v(lineOf(f.text, m.index), `stock icon class ${m[1]}`)));
      if (isCss(f)) {
        const { blocks } = cssBlocks(f.text);
        for (const b of blocks) for (const d of declarations(b.body)) {
          if (d.prop !== 'border-radius') continue;
          const px = Math.max(...d.value.split(/\s+/).map(x => minPx(x) ?? (x.endsWith('%') ? 999 : 0)));
          if (px >= 12 && !/(button|btn|control|pause|toggle|pill|focus)/i.test(b.selector)) {
            out.push(v(lineOf(f.text, b.start), `${b.selector} has border-radius ${d.value}: practical information sits on calm paper and ruled lines, not rounded panels`));
          }
        }
      }
      return out;
    },
  },
  {
    id: 'COPY-NO-SLOGANS',
    title: 'No generic wedding slogans',
    quote: 'Avoid … generic wedding slogans. The guest-facing design and words should remain ours.',
    file(f) {
      const out = [];
      if (!f.text || f.isTest || !(f.isSrc || f.isContent || f.ext === '.html')) return out;
      const phrases = ['two hearts', 'happily ever after', 'tying the knot', 'tie the knot', 'the big day', 'our big day',
        'forever and always', 'made for each other', 'love is in the air', 'soulmate', 'soul mate', 'two souls',
        'save the date', 'a new chapter', 'new journey', 'celebrate love', 'love story', 'love wins', 'better together',
        'mr & mrs', 'mr and mrs', 'flower arrangement', 'join us as we', 'request the pleasure', 'request the honour',
        'with hearts full', 'counting down', 'two families', 'hitched', 'once upon a time', 'fairy tale', 'fairytale'];
      const low = f.text.toLowerCase();
      for (const p of phrases) {
        let i = low.indexOf(p);
        while (i >= 0) { out.push(v(lineOf(f.text, i), `generic slogan "${p}"`)); i = low.indexOf(p, i + 1); }
      }
      return out;
    },
  },
  {
    id: 'COPY-NO-INVENTED-RELATIONSHIPS',
    title: 'Never generate memories or assume relationships in code',
    quote: 'Never generate personal memories or assume relationships. Keep the salutation editable verbatim, including honorifics and Gujarati.',
    file(f) {
      const out = [];
      if (!f.text || !f.isSrc || !isCode(f)) return out;
      const src = stripComments(f.text);
      each(/\b(aunt|aunty|auntie|uncle|cousin|bhabhi|masi|maasi|mami|kaka|kaki|foi|fai|nana|nani|dada|dadi|grandma|grandpa|grandmother|grandfather|bestie|niece|nephew)\b/gi, src,
        m => out.push(v(lineOf(src, m.index), `"${m[0]}" in code: relationships come only from the host's verbatim salutation or note`)));
      return out;
    },
  },
  {
    id: 'FIRST-SECONDS-NO-GATE',
    title: 'No countdown, loading ritual, sound, "enter" gate or embedded map on load',
    quote: 'No countdown, loading ritual, sound or “enter” gate. … No embedded map on load.',
    file(f) {
      const out = [];
      if (!f.text || f.isTest || !(f.isSrc || f.ext === '.html')) return out;
      const src = isCode(f) ? stripComments(f.text) : f.text;
      each(/<audio|<video|new Audio\(|\bautoplay\b|\bautoPlay\b|youtube\.com|youtu\.be|soundcloud|spotify|<iframe|maps\/embed|maps\.googleapis\.com|mapbox|leaflet/gi, src,
        m => out.push(v(lineOf(src, m.index), `"${m[0]}" is not allowed (sound, video, embedded map or third-party embed)`)));
      each(/\b(tap|click|touch)\s+(here\s+)?to\s+(enter|open|begin|start|continue)\b|>\s*Enter\s*</gi, src,
        m => out.push(v(lineOf(src, m.index), `"${m[0].trim()}" looks like an enter gate`)));
      for (const s of identifierSources(f)) {
        const bad = tokens(s.text).filter(t => ['countdown', 'splash', 'preloader', 'spinner', 'curtain', 'envelope'].includes(t));
        if (bad.length && !s.where.startsWith('file name') ) out.push(v(s.line, `${s.where}: ${bad.join(', ')} suggests a countdown or loading ritual`));
      }
      return out;
    },
  },
  {
    id: 'GU-LANG',
    title: 'Gujarati is real Unicode text marked lang="gu", never letter-spaced or split',
    quote: 'Use real Unicode text with lang="gu", proper shaping, no tracking or split-letter animations.',
    file(f) {
      const out = [];
      if (!f.text) return out;
      if (isCss(f)) {
        const { blocks } = cssBlocks(f.text);
        for (const b of blocks) {
          if (!/lang\(gu\)|\[lang=["']?gu|\.gu\b|names-gu/.test(b.selector)) continue;
          for (const d of declarations(b.body)) {
            if (d.prop === 'letter-spacing' && !/^(0|0px|0em|normal)$/.test(d.value)) out.push(v(lineOf(f.text, b.start), `letter-spacing ${d.value} on Gujarati`));
            if (d.prop === 'word-spacing' && !/^(0|normal)$/.test(d.value)) out.push(v(lineOf(f.text, b.start), `word-spacing ${d.value} on Gujarati`));
          }
        }
      }
      if ((isCode(f) || f.ext === '.html') && !f.isTest) {
        const src = stripComments(f.text);
        if (/[\u0A80-\u0AFF]/.test(src) && f.isSrc && !/lang\s*=\s*["'{]*gu/.test(src)) {
          out.push(v(lineOf(src, src.search(/[\u0A80-\u0AFF]/)), 'Gujarati text in a file with no lang="gu"'));
        }
        each(/\.split\(\s*["'`]{2}\s*\)|Array\.from\(\s*\w*(gu|guj|gujarati)\w*\s*\)|\[\.\.\.\s*\w*(gu|guj|gujarati)\w*\s*\]/gi, src,
          m => out.push(v(lineOf(src, m.index), `"${m[0]}" splits text into letters; Gujarati must stay one shaped string`)));
      }
      return out;
    },
  },
  {
    id: 'MOTION-TRANSFORM-OPACITY',
    title: 'Animate only transform and opacity',
    quote: 'Use lightweight transforms, opacity and a bounded number of layers. No scroll hijacking.',
    file(f) {
      const out = [];
      if (!f.text) return out;
      const ok = new Set(['transform', 'opacity', 'translate', 'rotate', 'scale', 'offset', 'animation-timing-function', 'transform-origin']);
      if (isCss(f)) {
        const { blocks, keyframes } = cssBlocks(f.text);
        for (const k of keyframes) {
          for (const d of declarations(k.body.replace(/[^{}]*\{/g, ';').replace(/}/g, ';'))) {
            if (!ok.has(d.prop)) out.push(v(lineOf(f.text, k.start), `@keyframes ${k.name} animates "${d.prop}"`));
          }
        }
        for (const b of blocks) for (const d of declarations(b.body)) {
          if (d.prop === 'transition' || d.prop === 'transition-property') {
            for (const part of d.value.split(',')) {
              const first = part.trim().split(/\s+/)[0];
              if (d.prop === 'transition' && /^[\d.]+m?s$/.test(first)) { out.push(v(lineOf(f.text, b.start), `${b.selector}: "transition: ${d.value}" animates every property`)); continue; }
              if (first === 'none') continue;
              if (!ok.has(first)) out.push(v(lineOf(f.text, b.start), `${b.selector}: transition on "${first}"`));
            }
          }
          if (d.prop === 'will-change' && d.value.split(',').some(x => !ok.has(x.trim()))) out.push(v(lineOf(f.text, b.start), `will-change: ${d.value}`));
        }
      }
      if (isCode(f) && !f.isTest) {
        const src = stripComments(f.text);
        each(/\.animate\(\s*\[([\s\S]*?)\]\s*,/g, src, m => {
          for (const k of m[1].matchAll(/([A-Za-z]+)\s*:/g)) {
            if (!['transform', 'opacity', 'offset', 'easing', 'composite'].includes(k[1])) out.push(v(lineOf(src, m.index), `Web Animation keyframe animates "${k[1]}"`));
          }
        });
        each(/\.style\.(top|left|right|bottom|width|height|margin\w*|padding\w*|background\w*|filter|fontSize|letterSpacing|clipPath)\s*=/g, src,
          m => out.push(v(lineOf(src, m.index), `style.${m[1]} changes layout or paint; use transform or opacity`)));
        each(/\b(lenis|locomotive-scroll|fullpage|scrollmagic|ScrollTrigger|ScrollSmoother)\b/g, src, m => out.push(v(lineOf(src, m.index), `${m[1]} hijacks scrolling`)));
        if (/addEventListener\(\s*["'](wheel|touchmove|scroll)["']/.test(src) && /preventDefault\(\)/.test(src)) out.push(v(1, 'wheel/touch listener with preventDefault() hijacks scrolling'));
      }
      if (isCss(f)) {
        const { blocks } = cssBlocks(f.text);
        for (const b of blocks) for (const d of declarations(b.body)) {
          if (d.prop === 'scroll-snap-type' && /mandatory/.test(d.value)) out.push(v(lineOf(f.text, b.start), 'scroll-snap mandatory hijacks scrolling'));
          if (/^(html|body)$/.test(b.selector.trim()) && /^overflow(-y)?$/.test(d.prop) && /hidden/.test(d.value)) out.push(v(lineOf(f.text, b.start), `${b.selector} overflow hidden blocks scrolling`));
        }
      }
      return out;
    },
  },
  {
    id: 'MOTION-IRIS-CEREUS',
    title: 'Iris sways one or two degrees; cereus opens once over about four seconds',
    quote: 'Animate the cereus once over roughly four seconds … The iris can sway by a degree or two.',
    file(f) {
      const out = [];
      if (!f.text || !isCss(f)) return out;
      const { blocks, keyframes } = cssBlocks(f.text);
      for (const k of keyframes) {
        if (!/iris/i.test(k.name)) continue;
        const degs = [...k.body.matchAll(/rotate\(\s*(-?[\d.]+)deg/g)].map(x => Math.abs(parseFloat(x[1])));
        const max = degs.length ? Math.max(...degs) : 0;
        if (max > 2 || (degs.length && max < 1)) out.push(v(lineOf(f.text, k.start), `@keyframes ${k.name} rotates up to ${max}deg; keep it to 1-2deg`));
      }
      for (const b of blocks) for (const d of declarations(b.body)) {
        if (!/^animation(-name)?$/.test(d.prop) || !/cereus/i.test(d.value)) continue;
        if (/infinite/.test(d.value)) out.push(v(lineOf(f.text, b.start), 'the cereus opens once, not on a loop'));
        const dur = d.value.match(/(?:^|\s)([\d.]+)(m?s)\b/);
        if (dur) {
          const s = parseFloat(dur[1]) / (dur[2] === 'ms' ? 1000 : 1);
          if (b.selector.includes('outer') || b.selector.includes('inner') || b.selector.includes('cereus')) {
            if (s > 4.5) out.push(v(lineOf(f.text, b.start), `cereus layer runs ${s}s; the whole opening is about 4s`));
          }
        }
      }
      return out;
    },
  },
  {
    id: 'SEC-NO-THIRD-PARTY',
    title: 'No third-party scripts, trackers, session replay or remote assets',
    quote: 'Keep credentials out of logs, analytics, referrers, third-party scripts, error reports and persistent browser storage. … Avoid third-party tracking and session replay.',
    file(f) {
      const out = [];
      if (!f.text || f.isTest || f.ext === '.md' || f.isLicence) return out;
      each(/googletagmanager|google-analytics|\bgtag\(|posthog|mixpanel|segment\.(com|io)|hotjar|clarity\.ms|fullstory|logrocket|@sentry\/|plausible|umami|@vercel\/analytics|@vercel\/speed-insights|connect\.facebook|doubleclick|newrelic|datadog|smartlook|mouseflow|heap\.io/gi, f.text,
        m => out.push(v(lineOf(f.text, m.index), `tracking or error-reporting service "${m[0]}"`)));
      each(/<(script|img|link|source|Script|Image)\b[^>]*\s(src|href)\s*=\s*\{?\s*["'`]https?:/g, f.text,
        m => out.push(v(lineOf(f.text, m.index), `<${m[1]}> loads a remote asset`)));
      each(/url\(\s*["']?https?:/g, f.text, m => out.push(v(lineOf(f.text, m.index), 'CSS url() loads a remote asset')));
      if (isCode(f) && f.isSrc) {
        each(/fetch\(\s*["'`]https?:\/\/(?!localhost)/g, f.text, m => out.push(v(lineOf(f.text, m.index), 'browser or server fetch to a third-party host')));
      }
      return out;
    },
  },
  {
    id: 'SEC-SECRETS',
    title: 'Privileged keys stay on the server; no secrets in code',
    quote: 'Never expose privileged database keys. … Keep credentials out of logs …',
    file(f) {
      const out = [];
      if (!f.text) return out;
      each(/NEXT_PUBLIC_\w*(KEY|SECRET|TOKEN|SUPABASE|DATABASE|PEPPER|SERVICE)\w*/g, f.text,
        m => out.push(v(lineOf(f.text, m.index), `${m[0]} would ship to every browser`)));
      each(/eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}|sk_live_[A-Za-z0-9]{10,}|sbp_[a-f0-9]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----/g, f.text,
        m => out.push(v(lineOf(f.text, m.index), 'a real-looking key or token is written into a file')));
      const privileged = /\b(SUPABASE_SERVICE_ROLE_KEY|SERVICE_ROLE|SUPABASE_SECRET\w*|DATABASE_URL|LINK_PEPPER|TOKEN_PEPPER|LINK_ENCRYPTION_KEY|ENCRYPTION_KEY)\b/g;
      const allowedPlace = f.isServer || f.isTest || /^(scripts|supabase)\//.test(f.relSite) || f.name === '.env.example' || f.ext === '.md';
      if (isCode(f) && !allowedPlace) each(privileged, f.text, m => out.push(v(lineOf(f.text, m.index), `${m[1]} used outside src/server/`)));
      if (f.isServer && isCode(f) && !/["']server-only["']/.test(f.text)) out.push(v(1, 'files in src/server/ must import "server-only"'));
      if (isCode(f) && /^\s*["']use client["']/m.test(f.text) && /from\s+["'](@\/server|\.\.?\/(\.\.\/)*server)\b/.test(f.text)) out.push(v(1, 'a client component imports server code'));
      if (f.isServer && /Math\.random\(/.test(f.text)) out.push(v(lineOf(f.text, f.text.indexOf('Math.random(')), 'Math.random() is not a secure source; use crypto.randomBytes'));
      each(/randomBytes\(\s*(\d+)\s*\)/g, f.text, m => { if (+m[1] < 32) out.push(v(lineOf(f.text, m.index), `randomBytes(${m[1]}) is too short for a link secret; use at least 32`)); });
      return out;
    },
  },
  {
    id: 'SEC-LINK-HANDLING',
    title: 'Link secret lives only in the #fragment, is removed from history, and is exchanged by POST',
    quote: 'Read the fragment immediately, remove it from browser history and exchange it over HTTPS by same-origin POST for a short-lived secure HttpOnly SameSite session …',
    file(f) {
      const out = [];
      if (!f.text || !isCode(f) || f.isTest) return out;
      const src = stripComments(f.text);
      each(/localStorage\.setItem\(\s*([^,]+),/g, src, m => {
        if (!/^["'`]rm\.(names-seen|motion)["'`]$/.test(m[1].trim())) out.push(v(lineOf(src, m.index), `localStorage key ${m[1].trim()}: only the non-identifying animation preference may be stored`));
      });
      each(/\bsessionStorage\b|\bindexedDB\b|document\.cookie\s*=/g, src, m => out.push(v(lineOf(src, m.index), `${m[0]}: no credentials or party data in browser storage`)));
      each(/[?&](token|secret|code|key|invite|t|s)=/g, src, m => out.push(v(lineOf(src, m.index), `"${m[0]}" puts a secret in the query string; use the #fragment`)));
      each(/searchParams\.get\(\s*["'](token|secret|code|key|invite)["']/g, src, m => out.push(v(lineOf(src, m.index), `${m[0]}: secrets never travel in the query string`)));
      each(/console\.(log|debug|info|trace)\(/g, src, m => { if (f.isSrc) out.push(v(lineOf(src, m.index), `console.${m[1]} in shipped code`)); });
      each(/console\.(error|warn)\(([^)]*)\)/g, src, m => { if (/secret|token|cookie|digest|headers|\bbody\b|\breq\b|\brequest\b/i.test(m[2])) out.push(v(lineOf(src, m.index), 'logging may include a credential')); });
      if (/src\/app\/api\/.*(exchange|session|rsvp|redeem|open)/.test(f.relSite) && /export\s+(async\s+)?function\s+GET|export\s+const\s+GET/.test(src)) {
        out.push(v(1, 'this endpoint exports GET; link previews and GETs must never consume invitations or record RSVPs'));
      }
      return out;
    },
  },
  {
    id: 'SEC-DATABASE',
    title: 'Every table has row-level security; only link digests are stored',
    quote: 'Store only a digest for token lookup. … Use restrictive database grants and row-level security for exposed tables.',
    file(f) {
      const out = [];
      if (!f.text || f.ext !== '.sql') return out;
      const src = f.text.replace(/--[^\n]*/g, '');
      const tables = [...src.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?(?:"?(\w+)"?\.)?"?(\w+)"?/gi)].map(m => m[2]);
      for (const t of tables) {
        if (!new RegExp(`alter\\s+table\\s+(?:only\\s+)?(?:"?\\w+"?\\.)?"?${t}"?\\s+enable\\s+row\\s+level\\s+security`, 'i').test(src)) {
          out.push(v(lineOf(src, src.search(new RegExp(`create\\s+table[^;]*\\b${t}\\b`, 'i'))), `table ${t} has no "enable row level security"`));
        }
      }
      each(/\b(token|secret|link|raw_token|link_secret|access_token|invite_secret)\s+(text|varchar|character varying|bytea)\b/gi, src,
        m => out.push(v(lineOf(src, m.index), `column "${m[1]}" would store a link secret; store a digest instead`)));
      each(/grant\s+[^;]*\bto\s+(anon|public)\b/gi, src, m => out.push(v(lineOf(src, m.index), `grant to ${m[1]}: deny by default`)));
      each(/create\s+policy[^;]*using\s*\(\s*true\s*\)/gi, src, m => out.push(v(lineOf(src, m.index), 'policy using (true) lets everyone read')));
      return out;
    },
  },
  {
    id: 'DATA-NO-REAL-GUESTS',
    title: 'No real guest data in the repository or preview builds',
    quote: 'Never commit real guest data or put it in preview builds.',
    file(f) {
      const out = [];
      if (!f.text || f.name === 'package-lock.json') return out;
      if (f.ext === '.csv') {
        const okPaths = ['fixtures/demo-invitations.csv', 'fixtures/template.csv'];
        const inTests = /^tests?\/fixtures\//.test(f.relSite);
        if (!okPaths.includes(f.relSite) && !inTests) out.push(v(1, `${f.relSite}: CSV files are allowed only as the demo, the empty template or test fixtures`));
        if (inTests) {
          const ids = f.text.replace(/^\uFEFF/, '').split(/\r?\n/).slice(1).map(l => l.split(',')[0]).filter(Boolean);
          for (const id of ids) if (!/^(RM0\d\d|TEST[\w-]*|"?(RM0\d\d|TEST[\w-]*)"?)$/.test(id)) out.push(v(1, `test fixture id "${id}" must be RM0xx or TEST…`));
        }
      }
      if (f.isLicence) return out;
      each(/(?<![\w.])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g, f.text, m => out.push(v(lineOf(f.text, m.index), `"${m[0]}" looks like a real Indian mobile number; use +91 00000 00000 style placeholders`)));
      each(/[\w.+-]+@([\w-]+\.)+[a-z]{2,}/gi, f.text, m => {
        if (!/@(example\.(com|org|net)|[\w-]+\.(test|invalid|example))$/i.test(m[0]) && !/@(types|next|supabase|playwright|vitest|testing-library)\//.test(m[0]) && !/noreply@anthropic\.com/.test(m[0])) {
          out.push(v(lineOf(f.text, m.index), `"${m[0]}" looks like a real email address; use @example.com`));
        }
      });
      return out;
    },
  },
];

// ---------------------------------------------------------------- tree rules
export const DEMO_CSV = 'invite_id,salutation,party_size,personal_note,sangeet,wedding,reception\nRM001,"Dear Mehta family,",4,,4,4,4\nRM002,"Dear Mira,",1,,0,1,0\nRM003,"Dear Anya and Dev,",2,,0,2,2\nRM004,"Dear Shah family,",4,,2,4,0\n';

export const TREE_RULES = [
  {
    id: 'DATA-DEMO-CSV',
    title: 'The exact demo CSV and a separate empty template are provided',
    quote: 'Provide this exact example as a downloadable demo CSV and a separate empty template.',
    applies: ctx => ctx.hasSite && ctx.exists('src/app'),
    check(ctx) {
      const d = [];
      const demo = ctx.read('fixtures/demo-invitations.csv');
      if (demo == null) d.push('site/fixtures/demo-invitations.csv is missing');
      else if (demo.replace(/\r\n/g, '\n').replace(/\n?$/, '\n') !== DEMO_CSV) d.push('demo CSV differs from the brief; it must match character for character');
      const tpl = ctx.read('fixtures/template.csv');
      if (tpl == null) d.push('site/fixtures/template.csv is missing');
      else if (tpl.trim().split(/\r?\n/).length !== 1) d.push('template.csv must contain only the header row');
      return d;
    },
  },
  {
    id: 'DESIGN-FONT-FILES',
    title: 'All three font families are present as WOFF2 with licences',
    quote: 'Self-host licensed WOFF2 files with their licences.',
    applies: ctx => ctx.hasSite && ctx.exists('src/app'),
    check(ctx) {
      const d = [];
      const dir = 'public/fonts';
      const files = ctx.list(dir);
      const woff = files.filter(x => x.endsWith('.woff2'));
      const slugs = { 'Noto Serif Gujarati': /noto-?serif-?gujarati/i, 'Cormorant Garamond': /cormorant/i, 'Source Sans 3': /source-?sans-?3/i };
      for (const [fam, re] of Object.entries(slugs)) if (!woff.some(x => re.test(x))) d.push(`no WOFF2 for ${fam} in site/${dir}`);
      const lic = files.filter(x => /(ofl|licen[cs]e)/i.test(x)).map(x => ctx.read(`${dir}/${x}`) || '').join('\n');
      for (const fam of Object.keys(slugs)) if (!lic.includes(fam)) d.push(`licence text for ${fam} not found in site/${dir}`);
      if (files.some(x => /\.(ttf|otf|woff)$/.test(x))) d.push('only WOFF2 files belong in public/fonts');
      return d;
    },
  },
  {
    id: 'SEC-HEADERS-CONFIG',
    title: 'Private no-store caching, noindex, no-referrer and secure headers are configured',
    quote: 'Apply private no-store caching, no indexing, no-referrer, request limits, origin and CSRF checks, secure headers and input validation.',
    applies: ctx => ctx.hasSite && ctx.exists('src/app'),
    check(ctx) {
      const cfg = ['next.config.ts', 'next.config.mjs', 'next.config.js', 'src/middleware.ts'].map(p => ctx.read(p) || '').join('\n');
      const need = ['no-store', 'noindex', 'no-referrer', 'Content-Security-Policy', 'frame-ancestors', 'X-Content-Type-Options', 'Permissions-Policy', 'Strict-Transport-Security'];
      const d = need.filter(n => !cfg.includes(n)).map(n => `"${n}" not set in next.config or middleware`);
      const src = ctx.srcText();
      if (!/rate|limit/i.test(src) || !/origin/i.test(src)) d.push('no request-limit or origin check found in src/');
      return d;
    },
  },
  {
    id: 'MOTION-CONTROLS',
    title: 'Pause flowers, reduced motion and hidden-tab stopping exist wherever motion exists',
    quote: 'Provide a persistent, discreet “Pause flowers” control. Honour reduced motion … Stop offscreen and on hidden tabs.',
    applies: ctx => ctx.hasSite && /@keyframes|\.animate\(|requestAnimationFrame/.test(ctx.srcText()),
    check(ctx) {
      const src = ctx.srcText();
      const d = [];
      if (!src.includes('Pause flowers')) d.push('no "Pause flowers" control text found');
      if (!/prefers-reduced-motion/.test(src)) d.push('no prefers-reduced-motion handling found');
      if (!/visibilitychange/.test(src)) d.push('animations are not stopped on hidden tabs (no visibilitychange handler)');
      if (!/IntersectionObserver/.test(src)) d.push('animations are not stopped offscreen (no IntersectionObserver)');
      return d;
    },
  },
  {
    id: 'SEC-FRAGMENT-FLOW',
    title: 'The /i page reads the fragment, clears history and exchanges by POST',
    quote: 'For example, use https://rutuwedsmalav.com/i#<random-secret>. The public page is generic.',
    applies: ctx => ctx.hasSite && ctx.exists('src/app/i'),
    check(ctx) {
      const src = ctx.srcText();
      const d = [];
      if (!/location\.hash/.test(src)) d.push('the invitation page never reads location.hash');
      if (!/history\.replaceState/.test(src)) d.push('the fragment is not removed with history.replaceState');
      if (!/method\s*:\s*["']POST["']/.test(src)) d.push('no same-origin POST exchange found');
      if (!/httpOnly\s*:\s*true/i.test(src) || !/sameSite/i.test(src)) d.push('session cookie is not set HttpOnly + SameSite');
      return d;
    },
  },
  {
    id: 'SEC-ENV-FILES',
    title: 'Only an example environment file with empty secrets is committed',
    quote: 'Provide … an example environment file with empty secrets …',
    applies: () => true,
    check(ctx) {
      const d = [];
      let tracked = [];
      try { tracked = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' }).split('\n'); } catch {}
      for (const t of tracked) {
        const base = path.basename(t);
        if (base.startsWith('.env') && base !== '.env.example') d.push(`${t} would be committed`);
      }
      const ex = ctx.read('.env.example');
      if (ex != null) ex.split('\n').forEach((l, i) => {
        if (!l.trim() || l.trim().startsWith('#')) return;
        const val = l.split('=').slice(1).join('=').trim();
        if (val && val !== '""' && val !== "''" && !/^(demo|preview|production|development|http:\/\/localhost:\d+|false|true|\d+)$/.test(val)) d.push(`.env.example line ${i + 1} has a value; secrets must be empty`);
      });
      return d;
    },
  },
  {
    id: 'CONTENT-APPROVAL',
    title: 'Story, trivia and FAQ facts are approved by the couple before launch',
    quote: 'Obtain approval for every fact. … No invented answers … Use a short contextual FAQ only where we supply answers … Hide unfinished sections in production.',
    applies: ctx => ctx.hasSite && ctx.exists('content'),
    check(ctx) {
      const d = [], pending = [];
      for (const name of ctx.list('content').filter(x => x.endsWith('.json'))) {
        let data;
        try { data = JSON.parse(ctx.read(`content/${name}`)); } catch { d.push(`content/${name} is not valid JSON`); continue; }
        const items = Array.isArray(data) ? data : (data.items || data.passages || data.rounds || []);
        items.forEach((it, i) => {
          if (!['approved', 'fixture', 'draft'].includes(it.status)) d.push(`content/${name} item ${i + 1} has no status (approved | fixture | draft)`);
          if (/faq/i.test(name) && it.status === 'approved' && it.source !== 'couple') d.push(`content/${name} item ${i + 1}: FAQ answers must come from the couple`);
          if (it.status !== 'approved') pending.push(`content/${name} item ${i + 1} is ${it.status || 'unmarked'}`);
        });
      }
      if (ctx.mode === 'launch' && pending.length) d.push(...pending.map(p => `${p}: launch needs approved facts or the section hidden`));
      return d;
    },
  },
];

// ---------------------------------------------------------------- runner
export function makeCtx(siteRoot, files, mode) {
  const has = fs.existsSync(siteRoot);
  let srcCache = null;
  return {
    siteRoot, files, mode, hasSite: has,
    exists: p => fs.existsSync(path.join(siteRoot, p)),
    read: p => { try { return fs.readFileSync(path.join(siteRoot, p), 'utf8'); } catch { return null; } },
    list: p => { try { return fs.readdirSync(path.join(siteRoot, p)); } catch { return []; } },
    srcText: () => srcCache ??= files.filter(f => (f.isSrc || /^next\.config/.test(f.relSite)) && f.text).map(f => f.text).join('\n'),
  };
}

export function runFileRules(f) {
  const out = [];
  for (const r of RULES) {
    for (const viol of r.file(f) || []) out.push({ rule: r.id, file: f.rel, ...viol });
  }
  return out;
}

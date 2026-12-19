// Builds the fictional demo store. Run with `npm run seed`.
// It issues one fresh link secret per demo invitation, keeps only its HMAC digest in the
// store, and writes the raw secrets to .demo-links.json: the simulated "shown once on issue"
// host view. Both files are gitignored. Real guests never pass through this script.
import { randomBytes, createHmac } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
if ((process.env.DATA_MODE || 'demo') !== 'demo') {
  process.stderr.write('seed only runs with DATA_MODE=demo\n');
  process.exit(1);
}

function parseCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some(x => x !== '')) rows.push(row);
      row = [];
    } else field += ch;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}

const [header, ...lines] = parseCsv(fs.readFileSync(path.join(root, 'fixtures/demo-invitations.csv'), 'utf8'));
const eventCols = header.slice(4);
const extras = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/demo-extras.json'), 'utf8'));

const pepper = randomBytes(32).toString('base64url');
const digest = secret => createHmac('sha256', pepper).update(secret).digest('base64url');

const invitations = [];
const links = {};
for (const cells of lines) {
  const [id, salutation, size, note, ...counts] = cells;
  const grants = {};
  eventCols.forEach((code, i) => { const n = Number(counts[i]); if (n > 0) grants[code] = n; });
  invitations.push({ id, salutation, partySize: Number(size), note: note || '', grants });
}
for (const g of extras.grants) invitations.find(x => x.id === g.invite_id).grants[g.event] = g.places;
for (const x of extras.invitations) {
  invitations.push({ id: x.invite_id, salutation: x.salutation, partySize: x.party_size, note: x.personal_note || '', grants: x.grants, linkKey: x.linkKey });
}
// Demo only: which fictional guests get the full invitation, and which come from outside Ahmedabad.
for (const inv of invitations) {
  inv.experience = extras.tiers?.[inv.id] === 'full' ? 'full' : 'invite';
  inv.visiting = extras.visiting?.[inv.id] === true;
}
for (const inv of invitations) {
  const secret = randomBytes(32).toString('base64url');
  inv.linkVersion = 1;
  inv.linkDigest = digest(secret);
  inv.revoked = false;
  links[inv.linkKey || inv.id] = secret;
  delete inv.linkKey;
}

fs.writeFileSync(path.join(root, '.demo-store.json'), JSON.stringify({ pepper, issuedAt: new Date().toISOString(), invitations }, null, 1));
fs.writeFileSync(path.join(root, '.demo-links.json'), JSON.stringify(links, null, 1));
process.stdout.write(`seeded ${invitations.length} fictional invitations\n`);

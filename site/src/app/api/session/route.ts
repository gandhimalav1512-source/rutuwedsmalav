import { exchange } from '@/server/handlers';

export const dynamic = 'force-dynamic';

// POST only. There is deliberately no GET: link previews and crawlers can never open an invitation.
export async function POST(req: Request) {
  return exchange(req);
}

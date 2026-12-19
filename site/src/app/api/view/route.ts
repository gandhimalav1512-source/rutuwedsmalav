import { currentView } from '@/server/handlers';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  return currentView(req);
}

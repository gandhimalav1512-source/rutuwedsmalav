import type { Metadata } from 'next';
import Link from 'next/link';
import { TopBar } from '@/components/TopBar';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Us, according to you · Rutu & Malav' };

export default function TriviaPage() {
  const sample = (process.env.DATA_MODE ?? 'demo') !== 'production';
  return (
    <main className="sheet trivia">
      <TopBar current="trivia" sample={sample} />
      <div className="column trivia-column">
        <h1 className="page-title">Us, according to you</h1>
        <img className="trivia-study" data-art="blossom" src="/art/blossom-turn.webp" alt="" aria-hidden="true" width={94} height={141} />
        <p>Five short rounds will appear here once we have each answered on our own, so neither of us can nudge the other.</p>
        <p><Link href="/i" className="text-link">Back to the invitation</Link></p>
      </div>
    </main>
  );
}

import type { Metadata } from 'next';
import { TopBar } from '@/components/TopBar';
import { CherryWash, Branch, IrisStudy, PetalLayer } from '@/components/Art';
import { Motion } from '@/components/Motion';
import { Invitation } from './Invitation';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Rutu & Malav' };

// The page itself is generic. Who it is for arrives only after the link is exchanged.
export default function InvitationPage() {
  const sample = (process.env.DATA_MODE ?? 'demo') !== 'production';
  return (
    <>
      <main className="sheet">
        <CherryWash />
        <Branch />
        <PetalLayer />
        <TopBar current="invitation" sample={sample} />
        <Invitation />
        <IrisStudy className="iris-sheet" />
      </main>
      <Motion />
    </>
  );
}

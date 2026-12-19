import type { Metadata } from 'next';
import { Blossoms } from '@/components/Blossoms';
import { Invitation } from './Invitation';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Rutu & Malav' };

// The page itself is generic. Who it is for arrives only after the link is exchanged.
export default function InvitationPage() {
  const sample = (process.env.DATA_MODE ?? 'demo') !== 'production';
  return (
    <>
      <Blossoms />
      <main className="sheet">
        <Invitation sample={sample} />
      </main>
    </>
  );
}

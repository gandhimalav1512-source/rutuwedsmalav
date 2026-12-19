import type { Metadata } from 'next';
import story from '../../../content/story.json';
import { TopBar } from '@/components/TopBar';
import { Motion } from '@/components/Motion';
import { Cereus } from '@/components/Cereus';
import { IrisStudy } from '@/components/Art';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Our Story · Rutu & Malav' };

type Passage = { status: string; voice: string; text: string; final?: boolean };

export default function StoryPage() {
  const sample = (process.env.DATA_MODE ?? 'demo') !== 'production';
  const items = story.items as Passage[];
  const body = items.filter(p => !p.final);
  const last = items.find(p => p.final);
  return (
    <>
      <main className="sheet story">
        <TopBar current="story" sample={sample} />
        <div className="column story-column">
          <h1 className="page-title">Our Story</h1>
          {sample && <p className="sample-note">These lines are placeholders. Our real story comes from a short interview with each of us.</p>}
          <ol className="passages">
            {body.map((p, i) => (
              <li key={i} className={`passage passage-${i % 2 ? 'right' : 'left'}`}>
                <img className="passage-study" data-art="blossom" src="/art/blossom-turn.webp" alt="" aria-hidden="true" width={94} height={141} loading="lazy" />
                <p className="passage-voice">{p.voice}</p>
                <p className="passage-text">{p.text}</p>
              </li>
            ))}
          </ol>
          <IrisStudy className="iris-story" />
          {last && <p className="final-line">{last.text}</p>}
        </div>
        <Cereus />
      </main>
      <Motion />
    </>
  );
}

import type { FullContent } from '@/lib/types';

export function Guide({ guide }: { guide: FullContent['guide'] }) {
  return (
    <section className="section guide" data-testid="guide" aria-labelledby="guide-h">
      <header className="section-head reveal">
        <p className="eyebrow">Before you arrive</p>
        <h2 className="heading" id="guide-h">An Ahmedabad survival guide.</h2>
      </header>
      <div className="card phrases reveal">
        <p className="eyebrow">A little Gujarati</p>
        <ul className="phrase-list">
          {guide.phrases.map(p => (
            <li className="phrase" key={p.say}>
              <span className="phrase-gu" lang="gu">{p.gu}</span>
              <span className="phrase-say">{p.say}</span>
              <span className="phrase-means">{p.means}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="house-rules">
        {guide.rules.map((r, i) => (
          <article className="card house-rule reveal" key={r.title}>
            <p className="house-no">{String(i + 1).padStart(2, '0')}</p>
            <h3 className="house-title">{r.title}</h3>
            <p className="house-text">{r.text}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

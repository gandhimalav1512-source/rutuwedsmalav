// Rutu's watercolour, separated into transparent layers. Positions are measured from the
// painting (941 px wide) and scale with --art, so nothing is ever stretched.

export function CherryWash() {
  return <img className="wash-cherry" data-art="wash" src="/art/wash-cherry.webp" alt="" aria-hidden="true" width={280} height={297} fetchPriority="high" />;
}

export function Branch() {
  return (
    <div className="branch" data-art="branch" aria-hidden="true">
      <img className="branch-twig" src="/art/twig-cherry.webp" alt="" width={712} height={278} fetchPriority="high" />
      <img className="branch-blossom" data-art="blossom" src="/art/blossom-turn.webp" alt="" width={94} height={141} />
    </div>
  );
}

export function IrisStudy({ className = '' }: { className?: string }) {
  return (
    <div className={`iris-study ${className}`} aria-hidden="true">
      <img data-art="iris" src="/art/iris.webp" alt="" width={254} height={623} loading="lazy" decoding="async" />
    </div>
  );
}

export function PetalLayer() {
  return <div className="petals" aria-hidden="true" />;
}

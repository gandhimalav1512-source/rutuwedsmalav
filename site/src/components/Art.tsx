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

// The same twig, entering from the other side: closes a composition without a second subject.
export function TwigAcross({ className = '' }: { className?: string }) {
  return <img className={`twig-across ${className}`} data-art="twig" src="/art/twig-cherry.webp" alt="" aria-hidden="true" width={712} height={278} loading="lazy" decoding="async" />;
}

// One small painted blossom, turned a little differently wherever it is used.
export function Sprig({ className = '' }: { className?: string }) {
  return <img className={`sprig ${className}`} data-art="blossom" src="/art/blossom-turn.webp" alt="" aria-hidden="true" width={94} height={141} loading="lazy" decoding="async" />;
}

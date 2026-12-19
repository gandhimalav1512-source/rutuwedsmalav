import { CherryWash, Branch, TwigAcross } from '@/components/Art';

export const dynamic = 'force-dynamic';

// The bare domain: a public calling card. No guest search, no private details.
export default function CallingCard() {
  return (
    <main className="sheet calling">
      <CherryWash />
      <Branch />
      <TwigAcross className="hero-twig" />
      <div className="calling-inner">
        <p className="calling-gu" lang="gu">ઋતુ અને માલવ</p>
        <h1 className="calling-names">Rutu <span className="amp">&amp;</span> Malav</h1>
        <span className="hairline" aria-hidden="true" />
        <p className="calling-line">Please open the personal invitation we sent you.</p>
      </div>
    </main>
  );
}

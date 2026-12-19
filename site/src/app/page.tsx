import { CherryWash, Branch } from '@/components/Art';

export const dynamic = 'force-dynamic';

// The bare domain: a public calling card. No guest search, no private details.
export default function CallingCard() {
  return (
    <main className="sheet card">
      <CherryWash />
      <Branch />
      <div className="column card-column">
        <p className="card-gu" lang="gu">ઋતુ અને માલવ</p>
        <h1 className="card-names">Rutu <span className="amp">&amp;</span> Malav</h1>
        <p className="card-line">Please open the personal invitation we sent you.</p>
      </div>
    </main>
  );
}

import { TwigAcross } from '@/components/Art';

// The guest's name appears once, on the opening screen; the closing line stays plain.
export function SignOff() {
  return (
    <section className="section signoff" data-testid="signoff" aria-label="Until then">
      <div className="reveal">
        <p className="signoff-line">See you in Ahmedabad.</p>
        <span className="hairline" aria-hidden="true" />
        <p className="signoff-names">Rutu &amp; Malav</p>
      </div>
      <TwigAcross className="signoff-twig" />
    </section>
  );
}

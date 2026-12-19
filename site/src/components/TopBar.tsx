import Link from 'next/link';

// Small text navigation, invitation first. The sample label shows whenever fictional data is used.
export function TopBar({ current, sample }: { current: 'invitation' | 'story' | 'trivia'; sample: boolean }) {
  const item = (key: typeof current, href: string, label: string) => (
    <Link href={href} aria-current={current === key ? 'page' : undefined} prefetch={false}>{label}</Link>
  );
  return (
    <header className="topbar">
      {sample && <p className="demo" data-testid="demo-banner">Sample invitation · fictional guests</p>}
      <nav data-testid="nav" aria-label="Sections" className="nav">
        {item('invitation', '/i', 'Invitation')}
        <span aria-hidden="true"> · </span>
        {item('story', '/story', 'Our Story')}
        <span aria-hidden="true"> · </span>
        {item('trivia', '/trivia', 'Trivia')}
      </nav>
    </header>
  );
}

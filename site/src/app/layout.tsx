import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://rutuwedsmalav.com'),
  title: 'Rutu & Malav',
  description: 'Rutu & Malav',
  robots: { index: false, follow: false, nocache: true },
  referrer: 'no-referrer',
  openGraph: { title: 'Rutu & Malav', description: 'Rutu & Malav', images: [{ url: '/art/paper-preview.png', width: 1200, height: 630, alt: '' }] },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#fcf5e9' };

// Runs before first paint: remembers only whether the names were already seen and the
// motion preference, and lifts a link secret out of the address bar before anything else loads.
const early = `(function(){try{var d=document.documentElement,l=window.localStorage;
if(l.getItem('rm.names-seen')==='1')d.setAttribute('data-names','en');
if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)d.setAttribute('data-motion','reduced');
else if(l.getItem('rm.motion')==='paused')d.setAttribute('data-motion','paused');}catch(e){}
try{var h=location.hash;if(location.pathname==='/i'&&h.length>1){window.__rmFragment=h.slice(1);history.replaceState(history.state,'','/i');}}catch(e){}})();`;

const fonts = [
  '/fonts/noto-serif-gujarati-gujarati-500-normal.woff2',
  '/fonts/cormorant-garamond-latin-600-normal.woff2',
  '/fonts/source-sans-3-latin-400-normal.woff2',
  '/fonts/source-sans-3-latin-600-normal.woff2',
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-motion="on" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: early }} />
        {fonts.map(f => <link key={f} rel="preload" href={f} as="font" type="font/woff2" crossOrigin="anonymous" />)}
      </head>
      <body>{children}</body>
    </html>
  );
}

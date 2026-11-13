import '@fontsource-variable/fraunces';
import '@fontsource-variable/inter';
import '@fontsource-variable/noto-serif-tamil';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
/** Set on previews, so search engines leave them out. */
const noindex = process.env.NEXT_PUBLIC_NOINDEX === 'true';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: 'Amara: remembered every year, kept for a hundred', template: '%s · Amara' },
  description:
    'Memorials for Tamil families: life stories, photos and the journey from home, with the yearly thivasam worked out and remembered for a hundred years.',
  openGraph: { siteName: 'Amara', type: 'website' },
  ...(noindex ? { robots: { index: false, follow: false } } : {}),
};

export const viewport: Viewport = { themeColor: '#faf6ef' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col antialiased">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">
          Skip to content
        </a>
        <Header />
        <main id="main" className="flex-1">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}

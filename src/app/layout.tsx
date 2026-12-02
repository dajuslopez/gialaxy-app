import type { Metadata } from 'next';
import { AppProviders } from '@/components/providers/AppProviders';
import './globals.css';

export const metadata: Metadata = {
  title: 'Gialaxy — Family Study & Quiz',
  description: 'Private bilingual English/Filipino family study and quiz platform.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-canvas text-ink antialiased overflow-x-hidden">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-brand-700 focus:px-4 focus:py-3 focus:text-white focus:shadow-lg"
        >
          Skip to main content
        </a>
        <AppProviders>
          <div id="main-content" className="min-h-screen w-full overflow-x-hidden">
            {children}
          </div>
        </AppProviders>
      </body>
    </html>
  );
}

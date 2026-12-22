import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Inter } from 'next/font/google';
import './globals.css';
import Navbar from '@/components/shared/Navbar';
import Footer from '@/components/shared/Footer';
import { ThemeLocaleProvider } from '@/components/shared/ThemeLocaleProvider';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'sale-me | Supply-Driven Talent Marketplace',
  description:
    'Candidates showcase their skills, academics, and experience while employers discover and invite matched talent directly.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.className} flex min-h-screen flex-col bg-slate-50 text-slate-900 antialiased`}>
        <ThemeLocaleProvider>
          <Suspense
            fallback={
              <div
                aria-hidden="true"
                className="sticky top-0 z-40 h-16 border-b border-slate-200 bg-white/95 backdrop-blur"
              />
            }
          >
            <Navbar />
          </Suspense>
          <main className="flex-1">{children}</main>
          <Footer />
        </ThemeLocaleProvider>
      </body>
    </html>
  );
}
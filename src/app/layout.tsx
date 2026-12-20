import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
});

export const metadata: Metadata = {
  title: 'MarketPulse AI — Crypto, Forex, Gold & Stocks Terminal',
  description:
    'Multi-asset market dashboard with real-time crypto, EUR/USD, XAU/USD gold, and stocks charts paired with an Anthropic Claude AI chart analyst.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable} dark`}>
      <body className="font-sans bg-[#090d16] text-[#e8edf5] antialiased min-h-screen">
        {children}
      </body>
    </html>
  );
}

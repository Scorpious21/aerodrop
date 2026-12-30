import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
  preload: true,
});

const SITE_URL = 'https://aerodrop.studio';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'AeroDrop — High-Speed Studio Media Transfer',
  description:
    'Mobile-first PWA and web studio app for high-speed peer-to-peer media transfer with 4-channel Prism WebRTC work-stealing, smart compression, and crash-safe IndexedDB resume.',
  alternates: {
    canonical: '/',
  },
  manifest: '/manifest.json',
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: 'AeroDrop — High-Speed Studio Media Transfer',
    description:
      'Peer-to-peer local media transfer with parallel WebRTC DataChannels, smart compression, and zero-RAM-bloat disk streaming.',
    url: SITE_URL,
    siteName: 'AeroDrop',
    type: 'website',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'AeroDrop — High-Speed Studio Media Transfer',
    description:
      'Peer-to-peer local media transfer with parallel WebRTC DataChannels and crash-safe resume.',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'AeroDrop',
  },
};

export const viewport: Viewport = {
  themeColor: '#07090D',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  colorScheme: 'dark',
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'AeroDrop',
  url: SITE_URL,
  applicationCategory: 'UtilitiesApplication',
  operatingSystem: 'Any',
  description:
    'Mobile-first PWA and web studio app for high-speed peer-to-peer media transfer with parallel WebRTC DataChannels, smart compression, and crash-safe resume.',
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'USD',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} dark`}>
      <body className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)] antialiased selection:bg-[#38BDF8]/30 selection:text-[#F1F5F9] overflow-x-hidden">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {children}
      </body>
    </html>
  );
}

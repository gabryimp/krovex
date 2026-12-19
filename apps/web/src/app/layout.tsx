import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { LanguageProvider } from '@/components/LanguageContext';
import { AnalyticsTracker } from '@/components/AnalyticsTracker';
import { DynamicBackdrop } from '@/components/DynamicBackdrop';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const jetbrains = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono' });

export const metadata: Metadata = {
  metadataBase: new URL(process.env['NEXT_PUBLIC_WEB_URL'] ?? 'https://krovex.gg'),
  title: 'Krovex — Less latency. More control.',
  description:
    'Reversible Windows gaming optimization suite with FiveM PC-Check Guard, GPU & MSI hardware tuning, DPAPI encrypted backups, live telemetry, and 6 languages.',
  icons: {
    icon: '/icon.png',
    apple: '/icon.png',
  },
  openGraph: {
    title: 'Krovex — Less latency. More control.',
    description:
      '92 reversible Windows tweaks, AI Auto-Config, FiveM PC-Check Guard, GPU Fan Curve & MSI Interrupt Affinity. Anti-cheat safe.',
    images: ['/icon.png'],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrains.variable} dark`}>
      <body className="relative flex min-h-screen flex-col bg-[#08090C] font-sans text-kx-text antialiased">
        <LanguageProvider>
          <DynamicBackdrop />
          <AnalyticsTracker />
          <Navbar />
          <main className="relative z-10 flex-1">{children}</main>
          <Footer />
        </LanguageProvider>
      </body>
    </html>
  );
}

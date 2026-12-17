import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { Providers } from './providers';
import { SUPPORT_WHATSAPP_CONTACT } from './_config/support-contact.config';
import {
  WHATSAPP_CONTACT_CLEARANCE_CLASS,
  WhatsAppContactButton,
} from '@/components/whatsapp-contact-button';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'Firmalo',
  description: 'Firmalo: Firma digital en México con Válidez Legal NOM-151',
  icons: { icon: '/isotipo-firmalo.svg' },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased ${WHATSAPP_CONTACT_CLEARANCE_CLASS}`}
      >
        <Providers>{children}</Providers>
        <WhatsAppContactButton {...SUPPORT_WHATSAPP_CONTACT} />
      </body>
    </html>
  );
}

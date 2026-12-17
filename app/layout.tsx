import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages, getTranslations } from 'next-intl/server';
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

/**
 * Metadatos del documento HTML en el idioma elegido.
 *
 * @returns Título, descripción e icono de la aplicación.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * // Next la invoca al renderizar cualquier ruta.
 * const metadata = await generateMetadata();
 * ```
 */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('common.metadata');
  return {
    title: 'Firmalo',
    description: t('description'),
    icons: { icon: '/isotipo-firmalo.svg' },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html lang={locale} suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased ${WHATSAPP_CONTACT_CLEARANCE_CLASS}`}
      >
        <Providers>{children}</Providers>
        <WhatsAppContactButton {...SUPPORT_WHATSAPP_CONTACT} />
        <NextIntlClientProvider locale={locale} messages={messages}>
          <Providers>{children}</Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}

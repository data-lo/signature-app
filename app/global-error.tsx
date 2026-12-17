'use client';

import { useEffect } from 'react';
import * as Sentry from '@sentry/nextjs';

import { Button } from '@/components/ui/button';
import { createTranslator } from 'next-intl';
import { LOCALE_COOKIE_NAME, resolveLocale, type AppLocale } from '@/i18n/config';
import { MESSAGES } from '@/i18n/messages';
import './globals.css';

/**
 * Idioma de la pantalla de error global, leído de la cookie `NEXT_LOCALE`.
 *
 * `global-error` reemplaza al layout raíz cuando éste falla, así que aquí no hay
 * `NextIntlClientProvider`: el idioma se resuelve a mano en el navegador.
 *
 * @returns El idioma guardado, o el idioma por omisión si no hay cookie o no es válido.
 * @throws Nunca lanza; fuera del navegador devuelve el idioma por omisión.
 * @example
 * ```ts
 * const locale = readCookieLocale(); // 'en'
 * ```
 */
function readCookieLocale(): AppLocale {
  if (typeof document === 'undefined') return resolveLocale(undefined);
  const match = document.cookie
    .split('; ')
    .find((entry) => entry.startsWith(`${LOCALE_COOKIE_NAME}=`));
  return resolveLocale(match?.split('=')[1]);
}

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * Último error boundary de la app: lo pinta Next cuando falla el propio layout raíz o un error de
 * render del cliente no tiene un `error.tsx` más cercano que lo atrape.
 *
 * Reporta el error a GlitchTip porque un error atrapado por un boundary ya no es "no controlado"
 * para el navegador, y la integración global del SDK no lo vería. Los errores del servidor
 * (con `digest`) ya los reportó `onRequestError`; volver a mandarlos aquí sólo agrega el lado del
 * cliente del mismo fallo, que GlitchTip agrupa.
 *
 * Reemplaza al layout raíz mientras se muestra, por eso trae su propio `<html>` y `<body>`.
 *
 * @param props.error - El error que llegó hasta aquí.
 * @param props.reset - Vuelve a intentar renderizar el segmento.
 * @returns La pantalla de error global.
 *
 * @example
 * ```tsx
 * // Lo monta Next; no se usa a mano.
 * <GlobalError error={error} reset={reset} />
 * ```
 */
export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  const locale = readCookieLocale();
  const t = createTranslator({
    locale,
    messages: MESSAGES[locale],
    namespace: 'common.globalError',
  });

  return (
    <html lang={locale}>
      <body className="flex min-h-dvh items-center justify-center bg-background p-6 text-foreground">
        <div className="flex max-w-md flex-col items-start gap-4">
          <h1 className="font-heading text-2xl font-medium">{t('title')}</h1>
          <p className="text-sm text-muted-foreground">{t('description')}</p>
          <Button type="button" onClick={reset}>{t('retry')}</Button>
        </div>
      </body>
    </html>
  );
}

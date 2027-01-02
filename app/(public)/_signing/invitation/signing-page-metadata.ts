import { getTranslations } from 'next-intl/server';
import type { Metadata } from 'next';

/**
 * Metadatos de las páginas públicas de firma (`/sign/:token`, `/sign/launch/:token`,
 * `/sign/session`).
 *
 * Sin `Referer`: el token va en la ruta, y sin esto el navegador lo mandaría a cada recurso que
 * cargue la página (el PDF prefirmado, Didit). Tampoco se indexan.
 */
export async function generateSigningPageMetadata(): Promise<Metadata> {
  const t = await getTranslations('publicSigning');
  return {
    title: t('pageTitle'),
    referrer: 'no-referrer',
    robots: { index: false, follow: false },
  };
}

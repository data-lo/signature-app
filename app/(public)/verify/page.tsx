import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { VerifyDocumentView } from './_components/VerifyDocumentView';

/**
 * Metadatos de la página de verificación en el idioma elegido.
 *
 * @returns Título y descripción traducidos.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * const metadata = await generateMetadata(); // { title: 'Verify document | Firmalo', ... }
 * ```
 */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('verification.page');
  return { title: t('metaTitle'), description: t('metaDescription') };
}

/**
 * `/verify`: consulta pública de verificación por archivo. No requiere sesión (ver
 * `PUBLIC_ROUTES` en `middleware.ts`).
 */
export default function VerifyDocumentPage() {
  return <VerifyDocumentView />;
}

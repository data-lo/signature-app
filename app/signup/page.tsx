import { getTranslations } from 'next-intl/server';
import { LocaleSwitcher } from '@/components/i18n/locale-switcher';
import Link from 'next/link';
import Image from 'next/image';
import SignupForm from './_components/SignupForm';

interface SignupPageProps {
  /** `rfc` es el nombre anterior del parámetro; se acepta para enlaces ya generados. */
  searchParams: Promise<{ taxId?: string; rfc?: string; token?: string }>;
}

/**
 * La clave del sitio de Turnstile se lee acá, en el servidor, y viaja al formulario como prop
 * (Server Component → Client Component). Es deliberado que NO sea una `NEXT_PUBLIC_*`: esas se
 * incrustan en el bundle durante `next build`, así que cada entorno (dev, staging, producción)
 * necesitaría su propia imagen. Leída en el servidor, la misma imagen sirve para todos y la clave
 * se resuelve por variable de entorno al arrancar el contenedor.
 *
 * La clave del sitio es pública por diseño (el navegador la manda a Cloudflare para pintar el
 * reto); la secreta, `TURNSTILE_SECRET_KEY`, vive solo en signature-server.
 *
 * Las URLs de los términos (`TERMS_URL`) y del aviso de privacidad (`PRIVACY_URL`) también se
 * leen en el servidor y viajan como props al formulario.
 */
export default async function SignupPage({ searchParams }: SignupPageProps) {
  const { taxId, rfc, token } = await searchParams;
  const t = await getTranslations('auth');
  const turnstileSiteKey = process.env.TURNSTILE_SITE_KEY;
  const termsUrl = process.env.TERMS_URL;
  const privacyUrl = process.env.PRIVACY_URL;

  return (
    <main className="min-h-screen bg-white text-[#202733] lg:grid lg:h-dvh lg:grid-cols-2 lg:overflow-hidden">
      <section className="flex flex-col bg-[#edf1f8] px-6 py-8 sm:px-12 lg:min-h-0 lg:px-[8.7%] lg:py-16">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" className="flex w-fit items-center gap-4">
          <Image
            src="/isotipo-firmalo.svg"
            alt=""
            width={40}
            height={40}
            className="size-10"
          />
          <span className="text-2xl font-bold tracking-tight">Firmalo</span>
          </Link>
          <LocaleSwitcher showLabel />
        </div>

        <div className="max-w-xl py-14 lg:my-auto lg:py-20">
          <p className="mb-2 text-sm font-bold tracking-[0.16em] text-[#3a5895]">
            {t('brand.eyebrow')}
          </p>
          <h1 className="text-4xl font-bold leading-[1.12] tracking-tight sm:text-5xl">
            {t('brand.title')}
          </h1>
          <p className="mt-6 text-lg leading-relaxed text-[#68717c] sm:text-xl">
            {t('brand.signupSubtitle')}
          </p>
        </div>

      </section>

      <section className="flex justify-center px-6 py-14 sm:px-12 lg:min-h-0 lg:overflow-y-auto lg:px-16 lg:py-20">
        <div className="my-auto w-full max-w-[504px]">
          <SignupForm
            defaultTaxId={taxId ?? rfc}
            invitationToken={token}
            turnstileSiteKey={turnstileSiteKey}
            termsUrl={termsUrl}
            privacyUrl={privacyUrl}
          />
        </div>
      </section>
    </main>
  );
}

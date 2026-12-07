import Link from 'next/link';
import Image from 'next/image';
import SignupForm from './_components/SignupForm';

interface SignupPageProps {
  searchParams: Promise<{ rfc?: string; token?: string }>;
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
 * Las URLs de los términos (`NEXT_PUBLIC_TERMS_URL`) y del aviso de privacidad
 * (`NEXT_PUBLIC_PRIVACY_URL`) también se leen acá y viajan como props. Por su prefijo, si están
 * definidas durante `next build` quedan fijas en la imagen; si no, se resuelven aquí al arrancar.
 */
export default async function SignupPage({ searchParams }: SignupPageProps) {
  const { rfc, token } = await searchParams;
  const turnstileSiteKey = process.env.TURNSTILE_SITE_KEY;
  const termsUrl = process.env.NEXT_PUBLIC_TERMS_URL;
  const privacyUrl = process.env.NEXT_PUBLIC_PRIVACY_URL;

  return (
    <main className="min-h-screen bg-white text-[#202733] lg:grid lg:h-dvh lg:min-h-0 lg:grid-cols-2 lg:overflow-hidden">
      <section className="flex flex-col bg-[#f7f5f2] px-6 py-8 sm:px-12 lg:h-full lg:px-[8.7%] lg:py-16">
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

        <div className="max-w-xl py-14 lg:my-auto lg:py-20">
          <p className="mb-2 text-sm font-bold tracking-[0.16em] text-[#3a5895]">
            FIRMA DE DOCUMENTOS
          </p>
          <h1 className="text-4xl font-bold leading-[1.12] tracking-tight sm:text-5xl">
            Tus documentos, en orden y al alcance.
          </h1>
          <p className="mt-6 text-lg leading-relaxed text-[#68717c] sm:text-xl">
            Crea tu cuenta para consultar solicitudes, dar seguimiento y firmar desde un mismo lugar.
          </p>
        </div>

      </section>

      <section className="flex justify-center px-6 py-14 sm:px-12 lg:h-full lg:overflow-y-auto lg:px-16 lg:py-20">
        <div className="my-auto w-full max-w-[504px]">
          <SignupForm
            defaultRfc={rfc}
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

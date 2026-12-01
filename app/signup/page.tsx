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
 */
export default async function SignupPage({ searchParams }: SignupPageProps) {
  const { taxId, rfc, token } = await searchParams;
  const turnstileSiteKey = process.env.TURNSTILE_SITE_KEY;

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
        <SignupForm
          defaultTaxId={taxId ?? rfc}
          invitationToken={token}
          turnstileSiteKey={turnstileSiteKey}
        />
      </div>
    </div>
  );
}

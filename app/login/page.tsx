import Link from 'next/link';
import Image from 'next/image';
import LoginForm from './_components/login-form';

interface LoginPageProps {
  searchParams: Promise<{ registered?: string; reset?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { registered, reset } = await searchParams;

  return (
    <main className="min-h-screen bg-white text-[#202733] lg:grid lg:grid-cols-2">
      <section className="flex flex-col bg-[#f7f5f2] px-6 py-8 sm:px-12 lg:min-h-screen lg:px-[8.7%] lg:py-16">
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
            Accede para consultar solicitudes, dar seguimiento y firmar desde un mismo lugar.
          </p>
        </div>

      </section>

      <section className="flex items-center justify-center px-6 py-14 sm:px-12 lg:px-16 lg:py-20">
        <div className="w-full max-w-[504px]">
          {registered === '1' && (
            <div className="mb-6 rounded-lg border border-green-200 bg-green-50 px-4 py-2 text-center text-sm text-green-700">
              Cuenta creada correctamente, inicia sesión
            </div>
          )}

          {reset === '1' && (
            <div className="mb-6 rounded-lg border border-green-200 bg-green-50 px-4 py-2 text-center text-sm text-green-700">
              Contraseña actualizada correctamente, inicia sesión
            </div>
          )}
          <LoginForm />
        </div>
      </section>
    </main>
  );
}

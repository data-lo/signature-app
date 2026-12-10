'use client';

import { useState, type FormEvent } from 'react';
import Image from 'next/image';
import { Loader2, SearchCheck } from 'lucide-react';

import { Button } from '@/components/ui/button';

import { useDocumentVerification } from '../_hooks/useDocumentVerification';
import { validateVerificationFile } from '../_schemas';
import { VerificationError } from './VerificationError';
import { VerificationFileUpload } from './VerificationFileUpload';
import { VerificationResult } from './VerificationResult';

/** Isotipo de Firmalo: el mismo de Login, Signup y la barra lateral (`BRAND_ISOTYPE_SRC`). */
export const VERIFY_BRAND_LOGO_SRC = '/isotipo-firmalo.svg';

/** Estado visible mientras se envía y analiza el archivo (anunciado a lectores de pantalla). */
export const VERIFYING_MESSAGE =
  'Verificando el archivo. Si es grande, la subida puede tardar unos segundos.';

const STEPS = [
  {
    title: 'Carga el archivo',
    description: 'Selecciona el XML de auditoría o el PDF final firmado.',
  },
  {
    title: 'Procesamos el archivo',
    description: 'Identificamos la evidencia disponible para su validación.',
  },
  {
    title: 'Consulta el resultado',
    description: 'Mostramos el estado y los datos verificables.',
  },
];

/**
 * Consulta pública `/verify`: cualquiera carga un PDF final firmado y ve si
 * corresponde a un documento firmado en Firmalo, sin iniciar sesión y sin cambiar de ruta.
 *
 * La pantalla no interpreta el archivo: lo valida (tipo, extensión, tamaño) para habilitar el
 * botón y lo manda tal cual al backend (ver `useDocumentVerification`). Elegir otro archivo
 * descarta el resultado anterior, para que nunca se lea el resultado de un archivo junto al
 * nombre de otro.
 *
 * En escritorio la introducción permanece fija y la consulta se desplaza en la columna derecha.
 * La marca usa el mismo isotipo que las demás pantallas públicas.
 *
 * @returns La página de verificación.
 *
 * @example
 * ```tsx
 * <VerifyDocumentView />
 * ```
 */
export function VerifyDocumentView() {
  const [file, setFile] = useState<File | null>(null);
  const [isFileLoading, setIsFileLoading] = useState(false);
  const { verify, result, failure, isPending, reset } =
    useDocumentVerification();

  const fileError = validateVerificationFile(file);
  const canVerify = !!file && !fileError && !isFileLoading && !isPending;

  const handleFileChange = (next: File | null) => {
    setFile(next);
    reset();
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (file && canVerify) verify(file);
  };

  return (
    <div className="min-h-dvh bg-white text-[#202733] lg:grid lg:h-dvh lg:grid-cols-2 lg:overflow-hidden">
      <main className="contents">
        <section className="flex flex-col gap-10 bg-[#f7f5f2] px-6 py-8 sm:px-12 lg:h-full lg:min-h-0 lg:px-[8.7%] lg:py-16">
        <div className="flex items-center gap-3">
          <Image
            src={VERIFY_BRAND_LOGO_SRC}
            alt="Firmalo"
            width={40}
            height={40}
            priority
            className="size-9 shrink-0 sm:size-10"
          />
          <span
            aria-hidden
            className="text-xl font-bold tracking-tight text-[#202733] sm:text-2xl"
          >
            Firmalo
          </span>
        </div>

        <header className="flex max-w-xl flex-col gap-4 py-6 lg:my-auto lg:py-12">
          <p className="text-sm font-bold tracking-[0.16em] text-[#3a5895] uppercase">
            Consulta pública
          </p>
          <h1 className="text-4xl font-bold leading-[1.12] tracking-tight text-[#202733] sm:text-5xl">
            Verifica la integridad de un documento
          </h1>
          <p className="text-lg leading-relaxed text-[#68717c] sm:text-xl">
            Comprueba que el XML de auditoría o el PDF final mantengan su integridad y no hayan sufrido modificaciones no autorizadas.
          </p>
        </header>
        </section>

        <section aria-label="Consulta de verificación" className="min-w-0 px-6 py-12 sm:px-12 lg:min-h-0 lg:overflow-y-auto lg:px-16 lg:py-16" tabIndex={0}>
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
        <section aria-labelledby="verification-how-title" className="space-y-5 border-b border-[#e3e4e5] pb-6">
          <div className="space-y-2">
            <h2 id="verification-how-title" className="text-lg font-semibold text-[#202733]">Cómo funciona</h2>
            <p className="text-sm text-[#68717c]">Una consulta simple, sin iniciar sesión.</p>
          </div>
          <ol className="flex flex-col gap-2">
            {STEPS.map((step, index) => (
              <li key={step.title} className="flex items-stretch gap-4">
                <span aria-hidden className="flex w-8 shrink-0 flex-col items-center">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#3a5895] text-sm font-semibold text-white">
                    {index + 1}
                  </span>
                  {index < STEPS.length - 1 && <span className="mt-2 w-px flex-1 bg-[#d6deeb]" />}
                </span>
                <div className={index < STEPS.length - 1 ? 'space-y-1 pb-4' : 'space-y-1'}>
                  <p className="text-sm font-semibold text-[#202733]">{step.title}</p>
                  <p className="text-sm leading-relaxed text-[#68717c]">{step.description}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
        <section aria-labelledby="verification-file-title" className="flex flex-col gap-4">
          <div className="space-y-2">
            <h2 id="verification-file-title" className="text-lg font-semibold text-[#202733]">Archivo a verificar</h2>
            <p className="text-sm leading-relaxed text-[#68717c]">Acepta el XML de auditoría (hasta 128 MB) o el PDF final firmado (hasta 25 MB) que descargaste de Firmalo.</p>
          </div>
          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-4"
            aria-busy={isPending}
          >
            <VerificationFileUpload
              file={file}
              onFileChange={handleFileChange}
              onLoadingChange={setIsFileLoading}
              errorMessage={fileError ?? undefined}
              disabled={isPending}
            />

            <Button
              type="submit"
              size="lg"
              className="min-h-11 w-full rounded-lg bg-[#3a5895] text-base font-semibold text-white hover:bg-[#2a407a]"
              disabled={!canVerify}
            >
              {isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  Verificando…
                </>
              ) : (
                <><SearchCheck className="size-4" aria-hidden />Verificar</>
              )}
            </Button>

            {isPending && (
              <p
                role="status"
                className="flex items-center gap-2 text-sm text-[#68717c]"
              >
                <Loader2 className="size-4 animate-spin" aria-hidden />
                {VERIFYING_MESSAGE}
              </p>
            )}
          </form>
        </section>

        {failure && <VerificationError failure={failure} />}
        {result && (
          <div className="[&_[data-slot=card]]:bg-transparent [&_[data-slot=card]]:py-0 [&_[data-slot=card]]:shadow-none [&_[data-slot=card]]:ring-0 [&_[data-slot=card-header]]:px-0 [&_[data-slot=card-content]]:px-0">
            <VerificationResult result={result} />
          </div>
        )}


        </div>
        </section>
      </main>
    </div>
  );
}

'use client';

import { Button } from '@/components/ui/button';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { getReturnDocumentPath } from '../_return-to-document';
import { ErrorAlert } from '@/components/ui/error-alert';
import { CardLoadingSkeleton } from '@/components/ui/card-loading-skeleton';
import { useIdentityVerification } from '../_hooks/useIdentityVerification';
import { useStartDiditVerification } from '../_hooks/useStartDiditVerification';
import { SigningCredentialStatus } from '@/lib/enums/identity';
import IdentityStepper from './IdentityStepper';
import DiditVerificationCard from './DiditVerificationCard';
import SignatureCard from './SignatureCard';

/**
 * Pantalla "Identidad y firma".
 *
 * Toda la pantalla se dibuja a partir de `signingCredentialStatus`, la variable global que
 * mantiene el backend. El frontend no combina banderas ni deduce el avance por su cuenta: si lo
 * hiciera, tendríamos dos versiones de la misma regla y tarde o temprano se contradirían.
 *
 * Los dos pasos —validar identidad y registrar firma— están siempre visibles; lo que cambia es
 * cuál está activo y cuál bloqueado.
 *
 * Esta vista sustituye al flujo anterior de documentos personales, en el que el usuario subía su
 * INE a mano junto con la firma: ahora la identificación la captura y valida Didit, así que la
 * pantalla permite dibujar la firma sólo después de que la identidad quedó aprobada. Los
 * componentes de aquel flujo siguen en `../../_components` sin consumidor — ver la nota en cada
 * uno.
 */
export default function IdentitySignatureView() {
  const t = useTranslations('identity.view');
  const { data, isLoading, isError, isFetching, refetch } = useIdentityVerification();
  const startMutation = useStartDiditVerification();
  const router = useRouter();
  const returned = useRef(false);

  useEffect(() => {
    const returnTo = getReturnDocumentPath(window.location.search);
    if (returnTo && !returned.current && !isFetching && data?.signingCredentialStatus === SigningCredentialStatus.Configured) {
      returned.current = true;
      router.push(returnTo);
    }
  }, [data?.signingCredentialStatus, isFetching, router]);

  if (isLoading) {
    return (
      <div className="flex w-full flex-col gap-6">
        <CardLoadingSkeleton label={t('loading')} rows={2} />
        <div aria-hidden="true"><CardLoadingSkeleton label={t('loading')} rows={3} footer /></div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex flex-col items-start gap-3">
        <ErrorAlert message={t('loadError')} />
        <Button
          variant="secondary"
          type="button"
          isLoading={isFetching}
          onClick={() => refetch()}
        >
          {t('retry')}
        </Button>
      </div>
    );
  }

  const { signingCredentialStatus: status } = data;

  return (
    <div
      id="signature-documents"
      className="flex w-full flex-col items-center gap-6"
    >
      {/* La explicación de la pantalla vive en su encabezado (ver la página). */}
      <div className="flex w-full flex-col gap-6">
        <IdentityStepper
          identity={status === SigningCredentialStatus.SignaturePending || status === SigningCredentialStatus.Configured ? 'done' : 'active'}
          signature={status === SigningCredentialStatus.Configured ? 'done' : status === SigningCredentialStatus.SignaturePending ? 'active' : 'blocked'}
        />
        <DiditVerificationCard
          data={data}
          onStart={() => startMutation.mutate()}
          starting={startMutation.isPending}
        />

        <SignatureCard status={status} />
      </div>
    </div>
  );
}

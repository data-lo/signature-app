'use client';

import { useTranslations } from 'next-intl';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Clock,
  Loader2,
  LockKeyhole,
  ScanFace,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
} from '@/components/ui/card';
import { SigningCredentialStatus } from '@/lib/enums/identity';
import type { CurrentIdentityVerification } from '../_requests';
import VerificationQrPanel from './VerificationQrPanel';
import IdentityVerificationDetails from './IdentityDetailDialog';
import IdentityStepHeader from './IdentityStepHeader';

interface DiditVerificationCardProps {
  data: CurrentIdentityVerification;
  onStart: () => void;
  starting: boolean;
}

/**
 * Dirección de soporte, sólo si el despliegue la configura. No se codifica una dirección de
 * ejemplo: un correo inventado en la pantalla de un usuario bloqueado es peor que no mostrar
 * ninguno, porque manda su mensaje a un buzón que no existe.
 *
 * TODO(staging/producción): definir `NEXT_PUBLIC_SUPPORT_EMAIL` en el entorno de ambos
 * despliegues antes de liberar esta pantalla. Es el único camino de salida para un usuario en
 * IDENTITY_VERIFICATION_MAX_ATTEMPTS_EXCEEDED o IDENTITY_VERIFICATION_FAILED: sin la variable,
 * la tarjeta lo remite a "el canal de atención de tu organización", que es correcto pero
 * genérico, y el usuario queda sin a quién escribir. Al ser `NEXT_PUBLIC_*` se resuelve en
 * tiempo de build, así que hay que definirla en la imagen/pipeline, no sólo en runtime.
 */
const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;

/**
 * La tarjeta de Didit: la misma caja cambia de contenido según el avance del usuario.
 *
 * Es una sola tarjeta y no una pantalla por estado porque el usuario vuelve a esta misma URL
 * desde el correo, desde el callback de Didit y desde el menú: lo que cambia es en qué punto
 * está, no dónde está.
 */
export default function DiditVerificationCard({
  data,
  onStart,
  starting,
}: DiditVerificationCardProps) {
  const t = useTranslations('identity.didit');
  const { signingCredentialStatus: status, verification } = data;

  switch (status) {
    case SigningCredentialStatus.IdentityVerificationPending:
    case SigningCredentialStatus.IdentityVerificationInProgress:
      /**
       * El backend sólo devuelve `url` mientras la sesión sigue viva. Si expiró estando el
       * usuario en esta pantalla, no se le deja un QR muerto: se le ofrece abrir una nueva.
       */
      return verification?.url ? (
        <StateCard
          tone="progress"
          title={t('inProgressTitle')}
          badge={<Badge variant="warning">{t('badges.pending')}</Badge>}
        >
          <VerificationQrPanel url={verification.url} />
        </StateCard>
      ) : (
        <StateCard
          tone="progress"
          icon={<Clock className="size-5" />}
          title={t('expiredTitle')}
          description={t('expiredDescription')}
        >
          <CardActions>
            <StartButton
              label={t('startNew')}
              onStart={onStart}
              starting={starting}
            />
          </CardActions>
        </StateCard>
      );

    case SigningCredentialStatus.IdentityVerificationInReview:
      return (
        <StateCard
          tone="progress"
          icon={<Clock className="size-5" />}
          title={t('inReviewTitle')}
          description={t('inReviewDescription')}
        />
      );

    case SigningCredentialStatus.IdentityVerificationRetryRequired:
      return (
        <StateCard
          tone="danger"
          icon={<AlertTriangle className="size-5" />}
          title={t('retryTitle')}
          description={
            verification?.failureReason ??
            t('retryDescription')
          }
        >
          <CardActions>
            <StartButton
              label={t('retry')}
              onStart={onStart}
              starting={starting}
            />
          </CardActions>
        </StateCard>
      );

    case SigningCredentialStatus.IdentityVerificationMaxAttemptsExceeded:
      return (
        <StateCard
          tone="muted"
          icon={<LockKeyhole className="size-5" />}
          title={t('maxAttemptsTitle')}
          description={t('maxAttemptsDescription')}
        >
          <SupportNote />
        </StateCard>
      );

    case SigningCredentialStatus.IdentityVerificationFailed:
      return (
        <StateCard
          tone="muted"
          icon={<LockKeyhole className="size-5" />}
          title={t('blockedTitle')}
          description={t('blockedDescription')}
        >
          <SupportNote />
        </StateCard>
      );

    case SigningCredentialStatus.SignaturePending:
    case SigningCredentialStatus.Configured:
      return (
        <StateCard
          tone="success"
          icon={<BadgeCheck className="size-5" />}
          title={t('verifiedTitle')}
        >
          <IdentityVerificationDetails data={data} />
        </StateCard>
      );

    case SigningCredentialStatus.IdentityVerificationRequired:
    default:
      return (
        <StateCard
          tone="primary"
          icon={<ScanFace className="size-5" />}
          title={t('requiredTitle')}
          description={t('requiredDescription')}
        >
          <CardActions>
            <StartButton
              label={t('start')}
              onStart={onStart}
              starting={starting}
              icon={<ArrowRight className="size-4" aria-hidden />}
            />
          </CardActions>
        </StateCard>
      );
  }
}

type Tone = 'primary' | 'progress' | 'success' | 'danger' | 'muted';

const STATUS_LABELS: Record<
  Tone,
  {
    variant: 'warning' | 'success' | 'destructive' | 'secondary';
    label: 'pending' | 'verified' | 'needsAttention' | 'locked';
  } | null
> = {
  primary: { variant: 'warning', label: 'pending' },
  progress: null,
  success: { variant: 'success', label: 'verified' },
  danger: { variant: 'destructive', label: 'needsAttention' },
  muted: { variant: 'secondary', label: 'locked' },
};

function StateCard({ tone, icon, title, badge, description, children }: {
  tone: Tone;
  icon?: React.ReactNode;
  title: string;
  badge?: React.ReactNode;
  description?: string;
  children?: React.ReactNode;
}) {
  const t = useTranslations('identity.didit.badges');
  const toneBadge = STATUS_LABELS[tone];
  const status =
    badge ??
    (toneBadge ? (
      <Badge variant={toneBadge.variant}>{t(toneBadge.label)}</Badge>
    ) : null);
  return (
    <Card className="rounded-xl ring-border [--card-spacing:--spacing(6)] sm:[--card-spacing:--spacing(8)]">
      <CardHeader>
        <IdentityStepHeader step={1} icon={icon ?? <ScanFace className="size-5" />} title={title} description={description} status={status} />
      </CardHeader>
      {children ? <CardContent className="sm:pl-[5.75rem]">{children}</CardContent> : null}
    </Card>
  );
}

function CardActions({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap justify-end gap-2">{children}</div>;
}

function StartButton({
  label,
  onStart,
  starting,
  icon,
}: {
  label: string;
  onStart: () => void;
  starting: boolean;
  icon?: React.ReactNode;
}) {
  const t = useTranslations('identity.didit');
  return (
    <Button type="button" className="min-h-11 rounded-lg bg-[#3a5895] px-4 font-semibold text-white hover:bg-[#2a407a]" onClick={onStart} disabled={starting}>
      {starting ? (
        <>
          <Loader2 className="size-4 animate-spin" />
          {t('opening')}
        </>
      ) : (
        <>
          {icon}
          {label}
        </>
      )}
    </Button>
  );
}

function SupportNote() {
  const t = useTranslations('identity.didit');
  return (
    <p className="text-sm text-muted-foreground">
      {t('support')}
      {SUPPORT_EMAIL ? (
        <>
          {': '}
          <a className="underline" href={`mailto:${SUPPORT_EMAIL}`}>
            {SUPPORT_EMAIL}
          </a>
        </>
      ) : (
        t('supportChannel')
      )}
    </p>
  );
}

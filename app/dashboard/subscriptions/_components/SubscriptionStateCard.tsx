'use client';

import { useTranslate } from '@/lib/i18n/use-translate';
import type { MessageKey } from '@/lib/i18n/global-translator';
import { useLocale, useTranslations } from 'next-intl';
import { ErrorAlert } from '@/components/ui/error-alert';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { Check, File, ScanFace, Loader2 } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { getErrorMessage } from '@/lib/error-handler';
import { useBillingAccess } from '@/lib/hooks/useBillingAccess';
import { usePermissions } from '@/lib/hooks/usePermissions';
import { useCancelSubscription } from '../_hooks/useCancelSubscription';
import { useResumeSubscription } from '../_hooks/useResumeSubscription';
import { formatPeriodEnd } from '../_utils/format-period-end';
import CancelSubscriptionDialog from './CancelSubscriptionDialog';
import CreditPurchaseDialog, {
  type CreditOffersStatus,
} from './CreditPurchaseDialog';
import { useCreditOffers } from '../_hooks/useCreditOffers';
import type { BillingAccess, BillingProfileStatus } from '@/lib/api/billing';
import { PLANS_ROUTE } from '@/lib/billing/organization-plan-access';

/** Título y descripción del plan con el que nace toda cuenta. */
export const FREE_PLAN_TITLE: MessageKey = 'subscriptions.card.freePlanTitle';
export const FREE_PLAN_DESCRIPTION: MessageKey =
  'subscriptions.card.freePlanDescription';

/** Aviso cuando no se pudieron consultar las ofertas de compra (no es lo mismo que no tenerlas). */
export const CREDIT_OFFERS_ERROR_MESSAGE: MessageKey =
  'subscriptions.card.offersError';

/** Nota del pie junto a "Comprar documentos": la compra es única y no toca el plan. */
export const PURCHASE_NOTE: MessageKey = 'subscriptions.card.purchaseNote';

type BadgeVariant = 'success' | 'warning' | 'destructive' | 'outline';

/**
 * Estado del perfil de facturación, rotulado como estado DEL PLAN (de ahí el masculino: la
 * tarjeta se encabeza con "Plan actual") y con el color de badge que le corresponde.
 */
const STATUS_BADGES: Record<
  BillingProfileStatus,
  { label: MessageKey; variant: BadgeVariant }
> = {
  FREE: { label: 'subscriptions.status.ACTIVE', variant: 'success' },
  INCOMPLETE: { label: 'subscriptions.status.INCOMPLETE', variant: 'warning' },
  ACTIVE: { label: 'subscriptions.status.ACTIVE', variant: 'success' },
  PAST_DUE: { label: 'subscriptions.status.PAST_DUE', variant: 'warning' },
  CANCELED: { label: 'subscriptions.status.CANCELED', variant: 'outline' },
};

/** Badge de un plan activo cuya baja ya está programada para el fin del periodo. */
const SCHEDULED_CANCELLATION_BADGE: { label: MessageKey; variant: BadgeVariant } = {
  label: 'subscriptions.status.scheduledCancellation',
  variant: 'warning',
};

/**
 * Rotula un plan del catálogo capitalizándolo. El catálogo es un conjunto abierto: traducirlo con
 * un mapa obligaría a desplegar esta app cada vez que el backend da de alta un plan.
 *
 * @param planType - Identificador del plan (`'plus'`, `'premium'`…).
 * @returns El identificador con la inicial en mayúscula.
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * planLabel('plus'); // 'Plus'
 * ```
 */
function planLabel(planType: string): string {
  return planType.charAt(0).toUpperCase() + planType.slice(1);
}

/**
 * Rótulo de sección en versalitas, el mismo patrón para "Plan actual", "Saldo disponible",
 * "Siguiente paso" y "Periodo".
 *
 * @param props.children - Texto del rótulo.
 * @returns Un párrafo pequeño en mayúsculas con espaciado amplio.
 * @throws Nunca lanza.
 *
 * @example
 * ```tsx
 * <Eyebrow>Saldo disponible</Eyebrow>
 * ```
 */
function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
      {children}
    </p>
  );
}

/**
 * Saldo de documentos destacado: la cifra grande en el color de marca y, al lado, qué significa.
 *
 * `documentsIncludedPerPeriod` nulo (lo fija el contrato) o `0` (el gratuito, que concede
 * documentos de bienvenida) no se anuncian: un tope que no existe o un "0 por periodo" no le
 * dicen nada útil a quien sí tiene saldo.
 *
 * **Compras independientes.** Con `BILLING.MANAGE`, cada saldo lleva su acción: «Comprar
 * documentos» y «Comprar firmas biométricas». Las ofertas se piden UNA vez aquí (`useCreditOffers`)
 * y cada botón recibe la de su tipo. Si la consulta falla, un solo `ErrorAlert` lo dice y los
 * botones quedan deshabilitados sin advertencias de "este plan no vende esto": la falla no se
 * presenta como falta de ofertas.
 *
 * @param props.available - Documentos disponibles.
 * @param props.documentsIncludedPerPeriod - Tope del plan por periodo, si lo fija.
 * @param props.billing - Estado de facturación, para el saldo biométrico.
 * @param props.canManage - Si el rol puede comprar; sin él no se consultan ofertas ni hay botones.
 * @returns El bloque del saldo.
 * @throws Nunca lanza.
 *
 * @example
 * ```tsx
 * <DocumentBalance available={76} documentsIncludedPerPeriod={null} billing={subscription} />
 * ```
 */
function DocumentBalance({ billing, canManage, offers, status }: {
  billing: BillingAccess;
  canManage: boolean;
  offers: ReturnType<typeof useCreditOffers>['data'];
  status: CreditOffersStatus;
}) {
  const t = useTranslations('subscriptions.balance');
  const tr = useTranslate();
  const items = [
    { type: 'document' as const, icon: File, count: billing.credits.document.available },
    { type: 'biometric' as const, icon: ScanFace, count: billing.credits.biometric.available },
  ];
  return (
    <Card className="rounded-2xl p-6 sm:p-8">
      <Eyebrow>{t('title')}</Eyebrow>
      <div className="grid gap-5 md:grid-cols-2">
        {items.map(({ type, icon: Icon, count }) => (
          <section key={type} className={`flex flex-col rounded-2xl border p-6 ${count <= 2 ? 'border-amber-200 bg-amber-50/30 dark:bg-amber-950/10' : 'bg-muted/30'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-3 font-semibold"><span className="rounded-lg border bg-background p-2 text-primary"><Icon className="size-5" /></span>{t(type === 'document' ? 'documents' : 'biometric')}</h3>
              {count <= 2 && <Badge variant="warning" className="rounded-full px-3 py-1"><span aria-hidden className="size-1.5 rounded-full bg-amber-500" />{t(count === 0 ? 'empty' : 'low')}</Badge>}
            </div>
            <p className="mt-5 flex items-baseline gap-3"><span className={`text-5xl font-semibold tabular-nums ${count === 0 ? 'text-muted-foreground' : ''}`}>{count}</span><span className="text-muted-foreground">{t('available')}</span></p>
            <p className="mt-3 flex-1 text-sm text-muted-foreground">{t(count === 0 ? 'emptyDescription' : type === 'document' ? 'documentDescription' : 'biometricDescription')}</p>
            {canManage && <div className="mt-6 flex justify-end border-t pt-4"><CreditPurchaseDialog creditType={type} offer={offers?.[type] ?? null} status={status} compact emphasis={count === 0} available={count} /></div>}
          </section>
        ))}
      </div>
      {canManage && <p className="text-sm text-muted-foreground">{tr(PURCHASE_NOTE)}</p>}
    </Card>
  );
}

function PlanCard({ title, description, badge, balance, aside, actions, feedback, benefits }: {
  title: string; description: string; badge: { label: MessageKey; variant: BadgeVariant };
  balance: ReactNode; aside?: ReactNode; note?: string; actions?: ReactNode; feedback?: ReactNode; benefits: string[];
}) {
  const t = useTranslations('subscriptions.card');
  const tr = useTranslate();
  return <div className="flex flex-col gap-6">
    <Card className="rounded-2xl p-6 sm:p-8">
      <div className="flex flex-wrap justify-between gap-4">
        <div className="space-y-3"><Eyebrow>{t('currentPlan')}</Eyebrow><div className="flex flex-wrap items-center gap-3"><h2 className="text-2xl font-semibold">{title}</h2><Badge variant={badge.variant} className="rounded-full px-3 py-1"><span aria-hidden className="size-1.5 rounded-full bg-current" />{tr(badge.label)}</Badge></div><p className="text-muted-foreground">{description}</p>{aside}</div>
        <div className="flex flex-wrap items-start gap-2">{actions}</div>
      </div>
      {benefits.length > 0 && <ul className="flex flex-wrap gap-x-8 gap-y-3 border-t pt-5">{benefits.map((benefit) => <li key={benefit} className="flex items-center gap-2 text-sm"><Check className="size-5 text-emerald-600" />{benefit}</li>)}</ul>}
      {feedback}
    </Card>
    {balance}
  </div>;
}

/**
 * "Ver planes" como acción secundaria del pie.
 *
 * @returns Enlace con aspecto de botón contorneado a `/dashboard/plans`.
 * @throws Nunca lanza.
 *
 * @example
 * ```tsx
 * <SeePlansButton />
 * ```
 */
function SeePlansButton({ primary = false }: { primary?: boolean }) {
  const t = useTranslations('subscriptions.card');
  return (
    <Link href={PLANS_ROUTE} className={buttonVariants({ variant: primary ? 'default' : 'secondary' })}>
      {t('seePlans')}
    </Link>
  );
}

/**
 * Estado actual de la suscripción de la CUENTA ACTIVA.
 *
 * Se lee del backend y no de la URL de retorno: es la única fuente que refleja lo que el webhook
 * ya confirmó. Justo después de pagar puede seguir diciendo "pendiente" unos segundos, y el aviso
 * de arriba explica esa espera. Cambiar de cuenta redibuja la tarjeta sola porque la cuenta va en
 * la `queryKey`.
 *
 * **Jerarquía de acciones:** las compras de documentos y firmas biométricas son primarias.
 * "Ver planes" y "Reanudar suscripción" son secundarias y "Cancelar suscripción" conserva su variante
 * destructiva atenuada, que no compite con la primaria.
 *
 * **Permisos:** comprar, cancelar y reanudar exigen `BILLING.MANAGE`; "Ver planes" es navegación y
 * le basta `BILLING.READ`, que ya exige la página. Esconder los botones no protege nada —cada
 * endpoint vuelve a exigir el permiso—; evita ofrecer una acción que respondería 403.
 *
 * @returns La tarjeta del plan, o su estado de carga o de error.
 * @throws Nunca lanza: los fallos de carga y de las operaciones se dibujan en la propia tarjeta.
 *
 * @example
 * ```tsx
 * <SubscriptionStateCard />
 * ```
 */
export default function SubscriptionStateCard() {
  const t = useTranslations('subscriptions.card');
  const tr = useTranslate();
  const locale = useLocale();
  const { data: subscription, isPending, isError } = useBillingAccess();
  const { can } = usePermissions();
  const canManage = can('BILLING.MANAGE');
  const offersQuery = useCreditOffers({ enabled: canManage });
  const offersStatus: CreditOffersStatus = offersQuery.isError
    ? 'error'
    : offersQuery.data
      ? 'ready'
      : 'loading';


  /**
   * Las mutaciones viven acá y no en sus botones: el modal de cancelación se cierra al confirmar,
   * así que su progreso y su posible error tienen que dibujarse en la tarjeta. Van antes de las
   * salidas tempranas por las reglas de los hooks.
   */
  const cancelMutation = useCancelSubscription();
  const resumeMutation = useResumeSubscription();

  /**
   * Un solo indicador para las dos: cancelar aparece cuando NO hay baja programada y reanudar
   * cuando SÍ, así que nunca están en curso a la vez ni sus errores compiten.
   */
  const operationInProgress =
    cancelMutation.isPending || resumeMutation.isPending;
  const operationError = cancelMutation.error ?? resumeMutation.error;

  if (isPending) {
    return (
      <div
        role="status"
        className="flex items-center gap-2 text-sm text-muted-foreground"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden />
        {t('loading')}
      </div>
    );
  }

  if (isError || !subscription) {
    return (
      <ErrorAlert message={t('loadError')} />
    );
  }

  if (!subscription.status) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t('noSubscriptionTitle')}</CardTitle>
          <CardDescription>
            {t('noSubscriptionDescription')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link href={PLANS_ROUTE} className={buttonVariants()}>
            {t('seePlans')}
          </Link>
        </CardContent>
      </Card>
    );
  }

  const balance = <DocumentBalance billing={subscription} canManage={canManage} offers={offersQuery.data} status={offersStatus} />;
  const benefits = [
    ...(subscription.status === 'FREE' ? [t('freeBenefitSign'), t('freeBenefitRecords'), t('freeBenefitPackages')] : []),
    ...(subscription.status !== 'FREE' && subscription.limits.documentsIncludedPerPeriod ? [t('includedDocuments', { count: subscription.limits.documentsIncludedPerPeriod })] : []),
    ...(subscription.status !== 'FREE' && subscription.actions.preApproval ? [t('benefitApproval')] : []),
    ...(subscription.status !== 'FREE' && subscription.actions.prioritySupport ? [t('benefitSupport')] : []),
  ];

  /**
   * El plan gratuito va antes del bloque general y no puede caer en él: comparte
   * `hasActiveSubscription: false` con un plan de pago caducado, pero significan lo contrario. Es
   * el plan con el que nace la cuenta y está vigente.
   *
   * Comprar documentos sueltos también vale aquí: es una compra única que no crea ni modifica
   * ninguna suscripción. Qué paquetes le corresponden lo decide el backend.
   */
  if (subscription.status === 'FREE') {
    return (
      <PlanCard
        title={tr(FREE_PLAN_TITLE)}
        description={tr(FREE_PLAN_DESCRIPTION)}
        badge={STATUS_BADGES.FREE}
        balance={balance}
        benefits={benefits}
        note={canManage ? tr(PURCHASE_NOTE) : undefined}
        feedback={canManage && offersQuery.isError ? <ErrorAlert message={tr(CREDIT_OFFERS_ERROR_MESSAGE)} /> : undefined}
        actions={
          <>
            <SeePlansButton primary />
          </>
        }
      />
    );
  }

  /**
   * Cancelar sólo con una suscripción activa que todavía se renueva: con la baja ya programada
   * sigue activa, y volver a ofrecerlo invitaría a un clic que el backend rechaza con 409.
   */
  const canCancel =
    subscription.hasActiveSubscription && !subscription.cancelAtPeriodEnd;

  /**
   * Contratar sólo donde el backend lo permite: `CreateSubscriptionCheckoutUseCase` rechaza con
   * 409 cualquier checkout sobre un perfil ACTIVE, incluido uno con la baja programada.
   */

  const periodEnd = formatPeriodEnd(subscription.currentPeriodEnd, locale);

  /**
   * Con la baja programada, este aviso SUSTITUYE al del periodo vigente: los dos hablan de la
   * misma fecha, y éste dice además que no se renovará.
   */
  const periodNote = subscription.cancelAtPeriodEnd
    ? periodEnd
      ? t('activeUntil', { date: periodEnd })
      : t('activeUntilPeriodEnd')
    : periodEnd
      ? t('periodUntil', { date: periodEnd })
      : null;

  const badge = subscription.cancelAtPeriodEnd
    ? SCHEDULED_CANCELLATION_BADGE
    : STATUS_BADGES[subscription.status];

  const actions = (
    <>
      {canManage && canCancel ? (
        <CancelSubscriptionDialog
          currentPeriodEnd={subscription.currentPeriodEnd}
          onConfirm={() => cancelMutation.mutate()}
          disabled={operationInProgress}
        />
      ) : null}
      {/**
       * El camino de vuelta: sin él, quien programa la baja no podría cancelar (ya está
       * programada) ni contratar (el checkout lo rechaza), y deshacerlo exigiría el Dashboard de
       * Stripe. Secundaria: la primaria del grupo es "Comprar documentos".
       */}
      {canManage && subscription.cancelAtPeriodEnd ? (
        <Button
          variant="outline"
          onClick={() => resumeMutation.mutate()}
          disabled={operationInProgress}
        >
          {t('resume')}
        </Button>
      ) : null}
      <SeePlansButton />
      {/**
       * No depende de la baja programada: los paquetes siguen disponibles porque el plan sigue
       * activo hasta el fin del periodo.
       */}
    </>
  );

  const hasActions = true;

  return (
    <PlanCard
      title={
        subscription.currentPlanType
          ? t('planName', { name: planLabel(subscription.currentPlanType) })
          : t('yourPlan')
      }
      description={
        subscription.hasActiveSubscription
          ? t('upToDate')
          : t('notEnabled')
      }
      badge={badge}
      balance={balance}
      benefits={benefits}
      aside={
        periodNote ? (
          <section aria-labelledby="period" className="flex flex-col gap-3">
            <Eyebrow>
              <span id="period">{t('period')}</span>
            </Eyebrow>
            <p className="text-sm text-muted-foreground">{periodNote}</p>
          </section>
        ) : undefined
      }
      note={canManage ? tr(PURCHASE_NOTE) : undefined}
      actions={hasActions ? actions : undefined}
      feedback={
        operationInProgress || operationError || (canManage && offersQuery.isError) ? (
          <div className="flex flex-col gap-2">
            {canManage && offersQuery.isError && <ErrorAlert message={tr(CREDIT_OFFERS_ERROR_MESSAGE)} />}
            {operationInProgress ? (
              <p
                role="status"
                className="flex items-center gap-2 text-sm text-muted-foreground"
              >
                <Loader2 className="size-4 animate-spin" aria-hidden />
                {cancelMutation.isPending
                  ? t('cancelling')
                  : t('resuming')}
              </p>
            ) : null}
            {operationError ? (
              <ErrorAlert message={<>
                {getErrorMessage(
                  operationError,
                  t('updateError'),
                )}
              </>} />
            ) : null}
          </div>
        ) : undefined
      }
    />
  );
}

'use client';

import { useTranslate } from '@/lib/i18n/use-translate';
import type { MessageKey } from '@/lib/i18n/global-translator';
import { useLocale, useTranslations } from 'next-intl';
import { useId } from 'react';
import { Check } from 'lucide-react';
import { Card, CardDescription, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { usePermissions } from '@/lib/hooks/usePermissions';
import { cn } from '@/lib/utils';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  formatAmount,
  formatInterval,
  formatPlanCadence,
} from '../_config/payment-services';
import type { PaymentService } from '../_interfaces/payment-service.interface';

/** Lo que se le dice a quien intenta contratar teniendo ya un plan. */
export const ACTIVE_SUBSCRIPTION_TOOLTIP: MessageKey = 'plans.card.activePlanTooltip';

interface PaymentServiceCardProps {
  service: PaymentService;
  featured?: boolean;
  /** `true` sólo en la tarjeta cuya compra se está abriendo. */
  isSubmitting: boolean;
  /** `true` mientras cualquier compra está en curso: evita abrir dos sesiones a la vez. */
  isAnySubmitting: boolean;
  /** El plan que la cuenta ya tiene contratado: lleva el badge y no se vuelve a ofrecer. */
  isCurrentPlan?: boolean;
  /**
   * La cuenta ya tiene una suscripción activa y este servicio es un plan. Deshabilita la
   * contratación y explica por qué. No aplica a las compras sueltas.
   */
  isBlockedByActiveSubscription?: boolean;
  onBuy: (priceId: string) => void;
}

/**
 * Sección "Incluye": los beneficios del plan, uno por renglón y en el orden recibido del backend.
 *
 * Todo sale de `descriptions`; aquí no se escribe ningún beneficio. Es una lista semántica
 * (`<ul>` + un `<li>` por beneficio) rotulada por su encabezado, para que el lector de pantalla
 * anuncie "Incluye, lista, 5 elementos". El ícono es decorativo (`aria-hidden`).
 *
 * Con la lista vacía o ausente no se pinta nada: un "Incluye" sin elementos sólo hace ruido.
 *
 * @param props.descriptions - Beneficios del plan.
 * @param props.headingId - Id único del encabezado "Incluye", para rotular la lista.
 * @returns La sección de beneficios, o nada.
 * @throws Nunca lanza.
 *
 * @example
 * ```tsx
 * <PlanDescriptions headingId="plus-includes" descriptions={['Hasta 10 documentos']} />
 * ```
 */
export function PlanDescriptions({
  descriptions,
  headingId,
  featured = false,
}: {
  featured?: boolean;
  descriptions?: readonly string[];
  headingId: string;
}) {
  const t = useTranslations('plans.card');
  if (!descriptions?.length) {
    return null;
  }

  return (
    <section className="flex flex-col gap-4 border-t pt-6">
      <h3
        id={headingId}
        className={cn("text-xs font-medium tracking-wider uppercase", featured ? "text-primary" : "text-muted-foreground")}
      >
        {t('includes')}
      </h3>
      <ul aria-labelledby={headingId} className="flex flex-col gap-4 text-base">
        {descriptions.map((description, index) => (
          // El backend garantiza que no hay repetidos; el índice conserva la identidad si se
          // reordena la lista.
          <li
            key={`${index}-${description}`}
            className="flex items-start gap-3 text-foreground"
          >
            <Check
              className={cn("mt-0.5 size-5 shrink-0", featured ? "text-primary" : "text-emerald-600")}
              aria-hidden
            />
            <span>{description}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function isEmpresaPlan(service: PaymentService) {
  return Boolean(service.interval) && (
    service.planType?.trim().toLowerCase() === 'empresa' ||
    /^plan\s+empresa\b/i.test(service.name.trim())
  );
}

export default function PaymentServiceCard({
  service,
  featured = isEmpresaPlan(service),
  isSubmitting,
  isAnySubmitting,
  isCurrentPlan = false,
  isBlockedByActiveSubscription = false,
  onBuy,
}: PaymentServiceCardProps) {
  const t = useTranslations('plans.card');
  const tr = useTranslate();
  const locale = useLocale();
  const interval = formatInterval(service.interval, service.intervalCount, tr);
  const { can } = usePermissions();
  const headingId = useId();

  const boton = (
    <Button
      fullWidth
      isLoading={isSubmitting}
      loadingText={t('redirecting')}
      type="button"
      variant={featured ? 'primary' : 'soft'}
      /**
       * Se deshabilitan todas las tarjetas mientras una compra está en curso: el navegador
       * ya está por irse a Stripe, y un segundo clic abriría otra sesión que nadie va a
       * usar y que igual se cobra como llamada al proveedor.
       */
      disabled={isAnySubmitting}
      /**
       * El bloqueo por suscripción activa va en `aria-disabled` y NO en `disabled`, y la
       * diferencia es justamente el tooltip: un botón `disabled` no recibe eventos de puntero ni
       * foco, así que la explicación de por qué no se puede pulsar no se mostraría nunca — el
       * usuario se quedaría con un botón muerto y sin motivo. Así sigue enfocable y anunciado
       * como no disponible, y el clic se corta abajo.
       */
      aria-disabled={isBlockedByActiveSubscription || undefined}
      onClick={() => {
        if (isBlockedByActiveSubscription) {
          return;
        }
        onBuy(service.priceId);
      }}
    >
      {service.interval ? t('subscribePlan') : t('buy')}
    </Button>
  );

  /**
   * Cuatro bloques, siempre los cuatro y en este orden: encabezado, precio, "Incluye" y compra.
   * La tarjeta es un `subgrid` de 4 filas del grid del catálogo (ver `PaymentServicesView`), así
   * que cada bloque mide lo que el más alto de su fila entre todas las tarjetas: el precio y el
   * botón quedan a la misma altura aunque un plan tenga una descripción más larga o más
   * beneficios. Por eso un bloque vacío se pinta igual, como contenedor sin contenido.
   */
  return (
    <Card
      data-testid="payment-service-card"
      className={cn("row-span-4 grid grid-rows-subgrid gap-0 rounded-2xl border py-0 shadow-sm", featured && "border-primary ring-1 ring-primary")}
    >
      <header className="flex flex-col gap-3 px-8 pt-8">
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-heading text-2xl font-semibold text-foreground">{service.name}</h2>
          <div className="flex flex-wrap gap-2">{featured && <Badge variant="outline" className="rounded-full border-primary/20 bg-primary/5 px-3 py-1 text-primary dark:bg-primary/15">{t('recommended')}</Badge>}{isCurrentPlan && <Badge variant="success">{t('currentPlan')}</Badge>}</div>
        </div>
        {!service.interval && <p className="text-xs font-medium text-muted-foreground">{formatPlanCadence(service.interval, service.intervalCount, tr)}</p>}
        {service.description ? (
          <CardDescription className="text-base">
            {service.description}
          </CardDescription>
        ) : null}
        {service.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={service.imageUrl}
            alt=""
            className="h-32 w-full rounded border border-input bg-muted object-contain"
          />
        ) : null}
      </header>

      <p className="flex flex-wrap items-baseline gap-x-2 px-8 py-6">
        <span className="font-heading text-5xl font-semibold tracking-tight text-foreground">
          {formatAmount(service.unitAmount, service.currency, locale)}
        </span>
        {interval ? (
          <span className="text-base text-muted-foreground">{interval}</span>
        ) : null}
      </p>

      <div className="px-8 pb-8">
        <PlanDescriptions
          headingId={headingId}
          descriptions={service.descriptions}
          featured={featured}
        />
      </div>

      {/**
       * Contratar es `BILLING.MANAGE`; entrar a esta pantalla sólo pide `BILLING.READ`. A quien
       * puede consultar el catálogo pero no comprar se le enseña el plan y su precio, y se le
       * quita el botón: `CreateSubscriptionCheckoutUseCase` lo rechazaría de todas formas. La
       * fila se conserva vacía para no descuadrar el subgrid.
       */}
      {can('BILLING.MANAGE') ? (
        <CardFooter className="mx-8 border-t bg-transparent px-0 py-6">
          {isBlockedByActiveSubscription ? (
            <Tooltip>
              <TooltipTrigger
                /**
                 * El envoltorio ocupa el ancho de la tarjeta porque el botón es `w-full`: sin esto
                 * el área que dispara el tooltip sería más angosta que el botón que explica, y
                 * habría una franja donde pulsar no hace nada y tampoco dice por qué.
                 */
                className="w-full"
                render={boton}
              />
              <TooltipContent>{tr(ACTIVE_SUBSCRIPTION_TOOLTIP)}</TooltipContent>
            </Tooltip>
          ) : (
            boton
          )}
        </CardFooter>
      ) : (
        <div aria-hidden />
      )}
    </Card>
  );
}

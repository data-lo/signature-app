'use client';

import { useTranslate } from '@/lib/i18n/use-translate';
import { useId, useState } from 'react';
import { Loader2, Plus } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import DocumentCreditPurchaseForm from './DocumentCreditPurchaseForm';
import { CREDIT_PURCHASE_TEXTS } from '../_utils/purchase-labels';
import type {
  CreditOffer,
  CreditType,
} from '../_interfaces/credit-offer.interface';

/** Estado de la consulta de ofertas que decide cómo se dibuja el botón. */
export type CreditOffersStatus = 'loading' | 'error' | 'ready';

/**
 * Acción de compra de UN tipo de crédito: «Comprar documentos» o «Comprar firmas biométricas».
 *
 * No consulta nada: recibe la oferta de su tipo y el estado de la consulta desde quien la hace
 * (`SubscriptionStateCard`), que la pide una sola vez para los dos botones y es quien informa un
 * fallo con `ErrorAlert`. Así un error de consulta nunca se presenta como "este plan no vende
 * esto".
 *
 * - `loading`: botón deshabilitado con indicador. No se esconde: un botón que aparece medio
 *   segundo después mueve la tarjeta bajo el cursor.
 * - `error`: botón deshabilitado y sin advertencia propia; el aviso es el `ErrorAlert` de la
 *   tarjeta.
 * - `ready` con `offer` en `null`: botón deshabilitado y la advertencia del tipo, visible y asociada
 *   al botón con `aria-describedby`.
 * - `ready` con oferta: el botón abre el formulario de compra con esa oferta y los textos del tipo.
 *
 * **Comprar créditos no toca la suscripción**, y por eso el botón convive con un plan activo,
 * con uno gratuito y con una baja ya programada sin ninguna condición extra.
 *
 * @param props.creditType - Tipo de crédito que compra este botón.
 * @param props.offer - Oferta de ese tipo, o `null` si el plan no tiene una.
 * @param props.status - Estado de la consulta de ofertas.
 * @returns El botón (habilitado o no), su advertencia si corresponde y su diálogo de compra.
 *
 * @example
 * ```tsx
 * <CreditPurchaseDialog creditType="biometric" offer={offers?.biometric ?? null} status="ready" />
 * ```
 */
export default function CreditPurchaseDialog({
  creditType,
  offer,
  status,
  compact = false,
  emphasis = false,
  available,
}: {
  creditType: CreditType;
  offer: CreditOffer | null;
  status: CreditOffersStatus;
  compact?: boolean;
  emphasis?: boolean;
  available?: number;
}) {
  const [open, setOpen] = useState(false);
  /**
   * Cada apertura monta un formulario nuevo —cantidad en 1, sin errores de un intento anterior—
   * sin depender de si el diálogo desmonta su contenido al cerrarse.
   */
  const [formKey, setFormKey] = useState(0);
  const warningId = useId();

  const tr = useTranslate();
  const textKeys = CREDIT_PURCHASE_TEXTS[creditType];
  const texts = {
    buyLabel: compact ? tr('subscriptions.balance.buy') : tr(textKeys.buyLabel),
    unavailableMessage: tr(textKeys.unavailableMessage),
    dialogDescription: tr(textKeys.dialogDescription),
  };

  if (status === 'loading') {
    return (
      <Button type="button" aria-label={tr(textKeys.buyLabel)} variant={compact && !emphasis ? 'secondary' : 'default'} disabled>
        <Loader2 className="animate-spin" aria-hidden />
        {texts.buyLabel}
      </Button>
    );
  }

  if (status === 'error' || offer === null) {
    const showWarning = status === 'ready';
    const disabledButton = (
      <Button
        type="button"
       
        aria-label={tr(textKeys.buyLabel)}
        variant={compact && !emphasis ? 'secondary' : 'default'}
        disabled
        aria-describedby={showWarning ? warningId : undefined}
      >
        <Plus aria-hidden />
        {texts.buyLabel}
      </Button>
    );
    if (!showWarning) return disabledButton;

    return (
      <div className="flex flex-col items-start gap-2">
        <Tooltip>
          <TooltipTrigger
            render={
              <span
                tabIndex={0}
                aria-label={texts.buyLabel}
                aria-describedby={warningId}
                className="inline-flex cursor-not-allowed"
              />
            }
          >
            {disabledButton}
          </TooltipTrigger>
          <TooltipContent>{texts.unavailableMessage}</TooltipContent>
        </Tooltip>
        <p id={warningId} className="sr-only">
          {texts.unavailableMessage}
        </p>
      </div>
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (nextOpen) {
          setFormKey((key) => key + 1);
        }
      }}
    >
      <DialogTrigger render={<Button variant={compact && !emphasis ? 'secondary' : 'default'} aria-label={tr(textKeys.buyLabel)} />}>
        <Plus className="size-4" aria-hidden />
        {texts.buyLabel}
      </DialogTrigger>

      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader className="border-b pb-5">
          <DialogTitle className="text-xl font-semibold">{tr(textKeys.buyLabel)}</DialogTitle>
          <DialogDescription>{texts.dialogDescription}</DialogDescription>
        </DialogHeader>

        <DocumentCreditPurchaseForm
          key={formKey}
          offer={offer}
          creditType={creditType}
          available={available}
        />
      </DialogContent>
    </Dialog>
  );
}

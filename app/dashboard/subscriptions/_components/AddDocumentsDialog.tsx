'use client';

import { useState } from 'react';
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
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { getErrorMessage } from '@/lib/error-handler';
import { useCreditOffers } from '../_hooks/useCreditOffers';
import DocumentCreditPurchaseForm from './DocumentCreditPurchaseForm';
import { BUY_DOCUMENTS_LABEL } from '../_utils/purchase-labels';
import type { CreditType } from '../_interfaces/credit-offer.interface';

/** Lo que se dice cuando el plan no tiene ningún paquete configurado. */
export const NO_OFFERS_MESSAGE =
  'No hay paquetes de documentos disponibles para tu plan.';

/**
 * "Comprar documentos": compra de documentos sueltos desde la sección de suscripción.
 *
 * **Las ofertas se consultan al montar y no al abrir el diálogo**, aunque cueste una petición por
 * visita a esta pantalla. Es lo que permite que el botón sepa de antemano si hay algo que vender:
 * sin ese dato sólo se podría abrir un diálogo para decir que está vacío, y la historia pide
 * justamente lo contrario — que el botón no permita iniciar la compra cuando el plan no tiene
 * paquetes.
 *
 * Hay como máximo una oferta por tipo (`creditType`): el botón se habilita si `GET
 * /payments/credit-offers` trae la de su tipo, y queda deshabilitado —explicando por qué— si llega
 * en `null` o si la consulta falló, con un mensaje distinto para cada caso. Cuántas unidades se
 * compran lo decide `DocumentCreditPurchaseForm`. El precio y los créditos vienen del catálogo
 * local: acá no se escribe ninguna cifra.
 *
 * **Comprar créditos no toca la suscripción**, y por eso el botón convive con un plan activo,
 * con uno gratuito y con una baja ya programada sin ninguna condición extra.
 *
 * @param props.creditType - Tipo de crédito que compra este botón; por omisión `document`.
 * @returns El botón (habilitado o no) con su diálogo de compra.
 *
 * @example
 * ```tsx
 * <AddDocumentsDialog creditType="biometric" />
 * ```
 */
export default function AddDocumentsDialog({
  creditType = 'document',
}: {
  creditType?: CreditType;
}) {
  const [open, setOpen] = useState(false);
  /**
   * Cada apertura monta un formulario nuevo —cantidad en 1, sin errores de un intento anterior—
   * sin depender de si el diálogo desmonta su contenido al cerrarse.
   */
  const [formKey, setFormKey] = useState(0);

  const { data, isLoading, isError, error } = useCreditOffers();
  /** La oferta de ESTE tipo; `null` si el plan no tiene una (no es un error). */
  const offer = data?.[creditType] ?? null;
  const biometric = creditType === 'biometric';
  const label = biometric ? 'Comprar firmas biométricas' : BUY_DOCUMENTS_LABEL;

  const hasOffer = offer !== null;

  /**
   * Mientras se sabe si hay paquetes, el botón se muestra deshabilitado en vez de esconderse: un
   * botón que aparece medio segundo después mueve el resto de la tarjeta bajo el cursor.
   */
  if (isLoading) {
    return (
      <Button type="button" variant={biometric ? 'outline' : 'brand'} disabled>
        <Loader2 className="size-4 animate-spin" aria-hidden />
        {label}
      </Button>
    );
  }

  /**
   * El plan no tiene paquetes configurados —o no se pudieron cargar—. En los dos casos no hay
   * compra que iniciar, así que el botón queda deshabilitado y explica por qué.
   *
   * El aviso va en `aria-disabled` y NO en `disabled`: un botón `disabled` no recibe eventos de
   * puntero ni foco, así que el tooltip que explica la situación no llegaría a verse nunca y el
   * usuario se quedaría con un botón muerto y sin motivo.
   */
  if (isError || !hasOffer) {
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant={biometric ? 'outline' : 'brand'}
              aria-disabled={true}
              className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
              onClick={(event) => event.preventDefault()}
            >
              <Plus className="size-4" />
              {label}
            </Button>
          }
        />
        <TooltipContent>
          {isError
            ? getErrorMessage(
                error,
                'No pudimos cargar los paquetes disponibles. Intenta de nuevo en unos minutos.',
              )
            : biometric
              ? 'No hay paquetes de firmas biométricas disponibles para tu plan.'
              : NO_OFFERS_MESSAGE}
        </TooltipContent>
      </Tooltip>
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
      <DialogTrigger
        render={<Button variant={biometric ? 'outline' : 'brand'} />}
      >
        <Plus className="size-4" />
        {label}
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>{label}</DialogTitle>
          <DialogDescription>
            Elige el paquete y cuántos quieres comprar. No modifica tu plan ni
            tu suscripción.
          </DialogDescription>
        </DialogHeader>

        <DocumentCreditPurchaseForm
          key={formKey}
          offer={offer}
          creditType={creditType}
        />
      </DialogContent>
    </Dialog>
  );
}

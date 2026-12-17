'use client';

import { useTranslate } from '@/lib/i18n/use-translate';
import { translate, type Translate } from '@/lib/i18n/global-translator';
import { useLocale, useTranslations } from 'next-intl';
import { ErrorAlert } from '@/components/ui/error-alert';
import { FieldError } from '@/components/ui/field';
import { useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DialogFooter } from '@/components/ui/dialog';
import { FieldGroup } from '@/components/ui/field';
import { Form } from '@/components/form/form';
import { FormInput } from '@/components/form/form-input';
import { formatAmount } from '@/lib/format-currency';
import { useCreateDocumentCreditCheckout } from '../_hooks/useCreateDocumentCreditCheckout';
import {
  MAX_DOCUMENT_CREDITS_PER_PURCHASE,
  createCreditPurchaseSchema,
  type DocumentCreditPurchaseFormInput,
  type DocumentCreditPurchaseFormValues,
} from '../_schemas';
import { resolveDocumentCreditCheckoutError } from '../_utils/document-credit-checkout-error';
import type {
  CreditOffer,
  CreditType,
} from '../_interfaces/credit-offer.interface';

/**
 * Rotula una cantidad de documentos en singular o plural.
 *
 * Un "1 documentos" delata que nadie miró la pantalla, y es justo el paquete más común del plan
 * gratuito.
 *
 * @param documents - Cantidad de documentos a rotular.
 * @returns El texto listo para pintar.
 *
 * @example
 * ```ts
 * documentsLabel(1); // "1 documento"
 * documentsLabel(10); // "10 documentos"
 * ```
 */
function documentsLabel(
  documents: number,
  biometric = false,
  t: Translate = translate,
): string {
  return t(
    biometric
      ? 'subscriptions.purchaseForm.biometricCount'
      : 'subscriptions.purchaseForm.documentCount',
    { count: documents },
  );
}

/**
 * Pinta la oferta que se va a comprar: nombre, créditos por unidad y precio unitario.
 *
 * @param props.offer - Oferta del catálogo local.
 * @param props.creditType - Tipo de crédito, para rotular documentos o firmas biométricas.
 * @returns El resumen de la oferta.
 *
 * @example
 * ```tsx
 * <OfferSummary offer={offer} creditType="document" />
 * ```
 */
function OfferSummary({
  offer,
  creditType,
}: {
  offer: CreditOffer;
  creditType: CreditType;
}) {
  const t = useTranslations('subscriptions.purchaseForm');
  const tr = useTranslate();
  const locale = useLocale();
  return (
    <div
      aria-label={t('offerLabel')}
      className="flex w-full items-baseline justify-between gap-3 rounded-lg border border-primary bg-primary/5 p-3"
    >
      <span className="flex flex-col">
        <span className="text-sm font-medium text-foreground">
          {offer.name}
        </span>
        <span className="text-sm text-muted-foreground">
          {documentsLabel(offer.quantity, creditType === 'biometric', tr)}
        </span>
      </span>
      <span className="font-heading text-lg font-medium text-foreground">
        {formatAmount(offer.amount, offer.currency, locale)}
      </span>
    </div>
  );
}

/**
 * Formulario de compra de créditos sueltos: la oferta de su tipo, cuántas unidades y el total a
 * pagar. Hay como máximo una oferta por tipo, así que no hay nada que elegir más que la cantidad.
 *
 * **La cantidad se elige aquí y queda bloqueada en Stripe.** El Checkout se abre con el Price de la
 * oferta por la cantidad elegida, sin dejar que se cambie allá; por eso el total que se muestra es
 * el que se cobra. El total es sólo informativo: el backend lo vuelve a calcular desde su catálogo
 * y nunca recibe un importe de esta pantalla.
 *
 * **El botón de pago se habilita con el esquema y no con `formState.isValid`.** `setError` fuerza
 * `isValid` a `false` hasta la siguiente validación, así que un fallo pasajero del proveedor dejaría
 * el botón muerto sin que el usuario pudiera reintentar. Con el esquema, un error de CAMPO —del
 * formulario o del backend— bloquea el envío hasta que se corrige, y un error de la compra en
 * general (`root.serverError`) se muestra sin impedir reintentar.
 *
 * Si el backend rechaza la cantidad, el error se asocia con el campo mediante
 * `setError('quantity', ...)` y se pinta debajo del selector; cualquier otro rechazo va a
 * `root.serverError`. En ninguno de los dos casos se redirige a Stripe.
 *
 * @param props.offer - La oferta del tipo de crédito que se compra.
 * @param props.creditType - Tipo de crédito; por omisión `document`.
 * @returns El formulario, con el pie del diálogo y su botón de pago.
 *
 * @example
 * ```tsx
 * <DocumentCreditPurchaseForm offer={offers.document} creditType="document" />
 * ```
 */
export default function DocumentCreditPurchaseForm({
  offer,
  creditType = 'document',
}: {
  offer: CreditOffer;
  creditType?: CreditType;
}) {
  const t = useTranslations('subscriptions.purchaseForm');
  const tr = useTranslate();
  const locale = useLocale();
  const checkout = useCreateDocumentCreditCheckout();
  /** Mismas reglas para los dos tipos; cambian los mensajes (documentos o firmas biométricas). */
  const purchaseSchema = useMemo(
    () => createCreditPurchaseSchema(creditType),
    [creditType],
  );

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<
    DocumentCreditPurchaseFormInput,
    unknown,
    DocumentCreditPurchaseFormValues
  >({
    resolver: zodResolver(purchaseSchema),
    mode: 'onChange',
    defaultValues: {
      // Una sola oferta por tipo: viaja fija y comprar es un clic.
      catalogPriceId: offer.catalogPriceId,
      quantity: 1,
    },
  });

  const values = useWatch({ control });
  const selectedOffer = offer;
  const parsedQuantity = purchaseSchema.shape.quantity.safeParse(
    values.quantity,
  );
  const quantity = parsedQuantity.success ? parsedQuantity.data : null;

  // Tras abrir la sesión el navegador se va a Stripe: el botón no debe volver a habilitarse.
  const isRedirecting = checkout.isSuccess;
  const isBusy = isSubmitting || isRedirecting;
  const hasFieldErrors = Boolean(errors.catalogPriceId || errors.quantity);
  const canSubmit =
    purchaseSchema.safeParse(values).success && !hasFieldErrors && !isBusy;

  /**
   * Abre el Checkout con la oferta y la cantidad ya validadas y transformadas por el esquema.
   *
   * Captura el rechazo de la petición en vez de dejarlo escapar: un error de cantidad se asocia
   * con su campo y cualquier otro va a `root.serverError`. En los dos casos el hook no llega a su
   * `onSuccess`, así que no se redirige a Stripe.
   *
   * @param formValues - Valores de salida del esquema: `quantity` ya es un número entero.
   * @returns Nada; si el backend acepta, el hook redirige a Stripe.
   *
   * @example
   * ```tsx
   * <Form onSubmit={handleSubmit(submitPurchase)} />
   * ```
   */
  async function submitPurchase(formValues: DocumentCreditPurchaseFormValues) {
    try {
      await checkout.mutateAsync({
        catalogPriceId: formValues.catalogPriceId,
        quantity: formValues.quantity,
      });
    } catch (error) {
      const serverError = resolveDocumentCreditCheckoutError(error);

      if (serverError.field === 'quantity') {
        setError(
          'quantity',
          { type: 'server', message: serverError.message },
          { shouldFocus: true },
        );
        return;
      }

      setError('root.serverError', {
        type: 'server',
        message: serverError.message,
      });
    }
  }

  return (
    <Form
      onSubmit={handleSubmit(submitPurchase)}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-2">
        <OfferSummary offer={offer} creditType={creditType} />
        {errors.catalogPriceId ? (
          <FieldError>{errors.catalogPriceId.message}</FieldError>
        ) : null}
      </div>

      <FieldGroup>
        <FormInput
          control={control}
          name="quantity"
          id="document-credit-quantity"
          label={t('quantity')}
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_DOCUMENT_CREDITS_PER_PURCHASE}
          step={1}
          required
          disabled={isBusy}
          description={t('quantityDescription', {
            max: MAX_DOCUMENT_CREDITS_PER_PURCHASE,
          })}
        />
      </FieldGroup>

      {selectedOffer ? (
        <dl
          aria-label={t('summaryLabel')}
          className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 rounded-lg bg-muted/50 p-3 text-sm"
        >
          <dt className="text-muted-foreground">{t('unitPrice')}</dt>
          <dd className="text-right text-foreground">
            {formatAmount(selectedOffer.amount, selectedOffer.currency, locale)}
          </dd>
          <dt className="text-muted-foreground">{t('quantity')}</dt>
          <dd className="text-right text-foreground">{quantity ?? '—'}</dd>
          <dt className="text-muted-foreground">{t('youReceive')}</dt>
          <dd className="text-right text-foreground">
            {quantity === null
              ? '—'
              : documentsLabel(
                  selectedOffer.quantity * quantity,
                  creditType === 'biometric',
                  tr,
                )}
          </dd>
          <dt className="font-medium text-foreground">{t('total')}</dt>
          <dd className="text-right font-heading text-lg font-medium text-foreground">
            {quantity === null
              ? '—'
              : formatAmount(
                  selectedOffer.amount * quantity,
                  selectedOffer.currency,
                  locale,
                )}
          </dd>
        </dl>
      ) : null}

      {/**
       * El error de la compra se dibuja AQUÍ y no en un error boundary: quien está comprando tiene
       * el diálogo abierto y el contexto delante, y llevárselo por una sesión que no pudo abrirse
       * —sin haber cobrado nada— le haría perder de vista lo que intentaba hacer.
       */}
      {errors.root?.serverError ? (
        <ErrorAlert message={errors.root.serverError.message} />
      ) : null}

      <DialogFooter>
        <Button type="submit" variant="brand" disabled={!canSubmit}>
          {isBusy ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              {t('redirecting')}
            </>
          ) : (
            t('continueToPayment')
          )}
        </Button>
      </DialogFooter>
    </Form>
  );
}

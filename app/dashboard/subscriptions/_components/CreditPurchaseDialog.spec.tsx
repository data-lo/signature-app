import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/test-utils';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { createDocumentCreditCheckoutRequest } from '../_requests';
import type { CreditOffer } from '../_interfaces/credit-offer.interface';
import CreditPurchaseDialog from './CreditPurchaseDialog';
import { CREDIT_PURCHASE_TEXTS } from '../_utils/purchase-labels';
import { translate } from '@/lib/i18n/global-translator';

jest.mock('../_requests');

const mockedCheckout = createDocumentCreditCheckoutRequest as jest.Mock;

const CHECKOUT_URL = 'https://checkout.stripe.com/c/pay/cs_test_123';

/** El ejemplo de la historia: Free → 1 documento por $39 MXN. */
const SINGLE_DOCUMENT_OFFER: CreditOffer = {
  catalogPriceId: 'precio-free-1',
  name: 'Documento adicional',
  quantity: 1,
  amount: 3900,
  currency: 'mxn',
  stripePriceId: 'price_extra_doc',
};

const BIOMETRIC_OFFER: CreditOffer = {
  catalogPriceId: 'precio-bio-10',
  name: 'Paquete biométrico',
  quantity: 10,
  amount: 29900,
  currency: 'mxn',
  stripePriceId: 'price_bio_10',
};

const biometricTrigger = () =>
  screen.getByRole('button', { name: /comprar firmas biométricas/i });

/** El paquete que se va a comprar, tal como lo pinta el formulario. */

/** «Comprar documentos» con la oferta de Free ya cargada: el caso de casi todas las pruebas. */
function DocumentPurchase() {
  return (
    <CreditPurchaseDialog
      creditType="document"
      offer={SINGLE_DOCUMENT_OFFER}
      status="ready"
    />
  );
}

const triggerButton = () =>
  screen.getByRole('button', { name: /comprar documentos/i });

const payButton = () =>
  screen.getByRole('button', { name: /pagar/i });

const quantityInput = () =>
  screen.getByRole('spinbutton', { name: /cantidad/i });

const summary = () => within(screen.getByLabelText('Resumen de la compra'));

/**
 * Abre el diálogo esperando antes a que el botón deje de estar deshabilitado: mientras se consulta
 * el catálogo hay un botón con el MISMO rótulo pero inerte, y `findByRole` lo encuentra primero.
 *
 * @returns Nada; deja el diálogo abierto con el formulario montado.
 *
 * @example
 * await openDialog();
 */
async function openDialog(): Promise<void> {
  await waitFor(() => expect(triggerButton()).not.toBeDisabled());
  await userEvent.click(triggerButton());
  await screen.findByRole('button', { name: /pagar/i });
}

/**
 * Escribe un valor crudo en el selector de cantidad, como lo entregaría el navegador.
 *
 * Se usa `fireEvent.change` y no `userEvent.type` porque jsdom sanea el valor de un
 * `input type="number"` en cada tecla y no deja escribir estados intermedios como `2.` o `-`.
 *
 * @param value - Texto del input: vacío, decimal, negativo, etc.
 * @returns Nada.
 *
 * @example
 * setQuantity('2.5');
 */
function setQuantity(value: string): void {
  fireEvent.change(quantityInput(), { target: { value } });
}

describe('CreditPurchaseDialog', () => {
  it('actualiza el saldo estimado al elegir una cantidad de paquetes biométricos', async () => {
    renderWithProviders(<CreditPurchaseDialog creditType="biometric" offer={BIOMETRIC_OFFER} status="ready" available={2} />);
    await userEvent.click(biometricTrigger());
    await userEvent.click(screen.getByRole('button', { name: '5' }));
    expect(quantityInput()).toHaveValue(5);
    expect(summary().getByText('50 firmas biométricas')).toBeInTheDocument();
    expect(summary().getByText('52')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reducir cantidad' }));
    expect(quantityInput()).toHaveValue(4);
    expect(summary().getByText('42')).toBeInTheDocument();
  });

  it.each([0, 5])('mantiene la compra secundaria con saldo %i', (available) => {
    renderWithProviders(<CreditPurchaseDialog creditType="document" offer={SINGLE_DOCUMENT_OFFER} status="ready" compact available={available} />);
    expect(screen.getByRole('button', { name: /comprar documentos/i })).toHaveAttribute('data-variant', 'soft');
  });

  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({
      activeAccount: {
        id: 'cuenta-1',
        accountType: 'PERSONAL',
        organizationId: null,
        roleId: null,
      },
    });
    mockedCheckout.mockResolvedValue({ checkoutUrl: CHECKOUT_URL });
  });

  it('compra la oferta biométrica y describe correctamente el saldo que se compra', async () => {
    renderWithProviders(
      <CreditPurchaseDialog
        creditType="biometric"
        offer={BIOMETRIC_OFFER}
        status="ready"
      />,
    );
    await userEvent.click(biometricTrigger());

    expect(
      screen.getByRole('heading', { name: 'Comprar firmas biométricas' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(translate(CREDIT_PURCHASE_TEXTS.biometric.dialogDescription)),
    ).toBeInTheDocument();

    expect(screen.getByText(/Paquete biométrico/)).toBeInTheDocument();
    expect(screen.getByText(/por firma biométrica/)).toHaveTextContent('$29.90');
    expect(screen.queryByText('Documento adicional')).not.toBeInTheDocument();
    expect(summary().getByText('10 firmas biométricas')).toBeInTheDocument();

    await userEvent.click(payButton());
    await waitFor(() =>
      expect(mockedCheckout.mock.calls[0][0]).toStrictEqual({
        catalogPriceId: 'precio-bio-10',
        quantity: 1,
      }),
    );
  });

  describe('con un solo paquete disponible', () => {
    /**
     * El precio y la cantidad vienen del catálogo local: los importes se afirman contra los del
     * fixture, no contra literales de la interfaz.
     */
    it('muestra el paquete con sus documentos y su precio del catálogo', async () => {
      renderWithProviders(<DocumentPurchase />);
      await openDialog();

      expect(screen.getByText(/por documento/)).toHaveTextContent('$39.00');
      expect(summary().getByText(/1 documento ×/)).toBeInTheDocument();
    });

    it('arranca con una unidad y muestra precio unitario, cantidad y total', async () => {
      renderWithProviders(<DocumentPurchase />);
      await openDialog();

      expect(quantityInput()).toHaveValue(1);
      expect(screen.getByText(/por documento/)).toHaveTextContent('$39.00');
      expect(summary().getAllByText('$39.00')).toHaveLength(2);
      expect(summary().getByText(/1 documento ×/)).toBeInTheDocument();
    });

    /** Hay una sola oferta por tipo: no hay nada que elegir y comprar es un clic. */
    it('permite continuar al pago sin tener que elegir nada', async () => {
      renderWithProviders(<DocumentPurchase />);
      await openDialog();

      await userEvent.click(payButton());

      await waitFor(() => expect(mockedCheckout).toHaveBeenCalledTimes(1));
      // react-query pasa un segundo argumento de contexto al mutationFn; sólo importa el primero.
      expect(mockedCheckout.mock.calls[0][0]).toStrictEqual({
        catalogPriceId: 'precio-free-1',
        quantity: 1,
      });
    });
  });

  describe('selección de cantidad', () => {
    it('recalcula documentos y total al escribir otra cantidad', async () => {
      renderWithProviders(<DocumentPurchase />);
      await openDialog();

      await userEvent.clear(quantityInput());
      await userEvent.type(quantityInput(), '5');

      expect(summary().getByText(/5 documentos ×/)).toBeInTheDocument();
      expect(summary().getAllByText('$195.00')).toHaveLength(2);
    });

    /** Criterio explícito: el submit manda SÓLO los dos campos, con la cantidad ya numérica. */
    it('envía la cantidad transformada a número y sólo catalogPriceId y quantity', async () => {
      renderWithProviders(<DocumentPurchase />);
      await openDialog();

      setQuantity('5');
      await userEvent.click(payButton());

      await waitFor(() => expect(mockedCheckout).toHaveBeenCalledTimes(1));
      const [payload] = mockedCheckout.mock.calls[0];
      expect(payload).toStrictEqual({
        catalogPriceId: 'precio-free-1',
        quantity: 5,
      });
      expect(typeof payload.quantity).toBe('number');
    });

    it('permite comprar el máximo permitido', async () => {
      renderWithProviders(<DocumentPurchase />);
      await openDialog();

      setQuantity('100');

      expect(summary().getAllByText('$3,900.00')).toHaveLength(2);
      await userEvent.click(payButton());
      await waitFor(() =>
        expect(mockedCheckout.mock.calls[0][0]).toStrictEqual({
          catalogPriceId: 'precio-free-1',
          quantity: 100,
        }),
      );
    });

    it.each([
      ['vacía', '', 'Debes seleccionar al menos un documento.'],
      ['cero', '0', 'Debes seleccionar al menos un documento.'],
      ['negativa', '-1', 'Debes seleccionar al menos un documento.'],
      ['decimal', '2.5', 'La cantidad debe ser un número entero.'],
      ['mayor al máximo', '101', 'Puedes comprar máximo 100 documentos.'],
    ])(
      'con una cantidad %s muestra el error, deshabilita el pago y no crea Checkout',
      async (_caso, value, message) => {
        renderWithProviders(<DocumentPurchase />);
        await openDialog();

        setQuantity(value);

        expect(await screen.findByText(message)).toBeInTheDocument();
        expect(quantityInput()).toHaveAttribute('aria-invalid', 'true');
        expect(payButton()).toBeDisabled();
        // Ni forzando el envío del formulario (Enter en el campo) se crea el Checkout.
        fireEvent.submit(quantityInput().closest('form')!);
        await waitFor(() => expect(mockedCheckout).not.toHaveBeenCalled());
      },
    );

    it('vuelve a habilitar el pago al corregir la cantidad', async () => {
      renderWithProviders(<DocumentPurchase />);
      await openDialog();

      setQuantity('0');
      await waitFor(() => expect(payButton()).toBeDisabled());

      setQuantity('3');

      await waitFor(() => expect(payButton()).not.toBeDisabled());
      expect(
        screen.queryByText('Debes seleccionar al menos un documento.'),
      ).not.toBeInTheDocument();
    });
  });

  describe('cuando el backend rechaza la compra', () => {
    /**
     * El backend es quien decide: si su máximo es otro, su mensaje se asocia con el campo de
     * cantidad mediante `setError` y el pago se queda bloqueado hasta corregirla. La redirección
     * no se afirma (jsdom no deja interceptar `window.location.assign`), pero el diálogo sigue
     * abierto y sin el estado de "Redirigiendo".
     */
    it('muestra debajo de la cantidad el rechazo de cantidad y no redirige', async () => {
      mockedCheckout.mockRejectedValue({
        response: {
          status: 400,
          data: {
            statusCode: 400,
            message: 'Puedes comprar máximo 50 documentos.',
            field: 'quantity',
            maxQuantity: 50,
          },
        },
      });

      renderWithProviders(<DocumentPurchase />);
      await openDialog();

      setQuantity('60');
      await userEvent.click(payButton());

      expect(
        await screen.findByText('Puedes comprar máximo 50 documentos.'),
      ).toBeInTheDocument();
      expect(quantityInput()).toHaveAttribute('aria-invalid', 'true');
      expect(payButton()).toBeDisabled();
      expect(
        screen.queryByText(/redirigiendo a stripe/i),
      ).not.toBeInTheDocument();

      setQuantity('40');

      await waitFor(() =>
        expect(
          screen.queryByText('Puedes comprar máximo 50 documentos.'),
        ).not.toBeInTheDocument(),
      );
      expect(payButton()).not.toBeDisabled();
    });

    it('muestra en el formulario el rechazo de la oferta', async () => {
      mockedCheckout.mockRejectedValue({
        response: {
          status: 404,
          data: {
            message:
              'El paquete de documentos seleccionado no está disponible.',
          },
        },
      });

      renderWithProviders(<DocumentPurchase />);
      await openDialog();
      await userEvent.click(payButton());

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'El paquete de documentos seleccionado no está disponible.',
      );
      expect(quantityInput()).not.toHaveAttribute('aria-invalid');
    });

    /**
     * El fallo se dibuja DENTRO del diálogo y no levanta el error boundary: no se ha cobrado
     * nada, el usuario sigue en su sitio y puede reintentar sin perder el contexto.
     */
    it('muestra un error genérico si el proveedor falla y deja reintentar', async () => {
      mockedCheckout
        .mockRejectedValueOnce(new Error('Stripe caído'))
        .mockResolvedValueOnce({ checkoutUrl: CHECKOUT_URL });

      renderWithProviders(<DocumentPurchase />);
      await openDialog();
      await userEvent.click(payButton());

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'No pudimos abrir el pago. Intenta de nuevo en unos minutos.',
      );
      expect(summary().getByText(/1 documento ×/)).toBeInTheDocument();

      await userEvent.click(payButton());
      await waitFor(() => expect(mockedCheckout).toHaveBeenCalledTimes(2));
    });
  });

  /** Cada botón depende sólo de la oferta de su tipo. */
  describe('estados del botón', () => {
    it.each([
      ['document', /comprar documentos/i],
      ['biometric', /comprar firmas biométricas/i],
    ] as const)(
      '%s: mientras cargan las ofertas queda deshabilitado y sin advertencia',
      (creditType, name) => {
        renderWithProviders(
          <CreditPurchaseDialog
            creditType={creditType}
            offer={null}
            status="loading"
          />,
        );

        expect(screen.getByRole('button', { name })).toBeDisabled();
        expect(
          screen.queryByText(
            translate(CREDIT_PURCHASE_TEXTS[creditType].unavailableMessage),
          ),
        ).not.toBeInTheDocument();
      },
    );

    it.each([
      [
        'document',
        /comprar documentos/i,
        translate(CREDIT_PURCHASE_TEXTS.document.unavailableMessage),
      ],
      [
        'biometric',
        /comprar firmas biométricas/i,
        translate(CREDIT_PURCHASE_TEXTS.biometric.unavailableMessage),
      ],
    ] as const)(
      '%s: sin oferta queda deshabilitado con su advertencia específica',
      async (creditType, name, warning) => {
        renderWithProviders(
          <CreditPurchaseDialog
            creditType={creditType}
            offer={null}
            status="ready"
          />,
        );

        const button = screen.getByRole('button', { name });
        expect(button).toBeDisabled();
        expect(button).toHaveAccessibleDescription(warning);
        expect(screen.getByText(warning)).toHaveClass('sr-only');

        await userEvent.hover(button.parentElement!);
        expect(await screen.findByText(warning, { selector: '[data-slot="tooltip-content"]' })).toBeInTheDocument();

        await userEvent.click(button);
        expect(
          screen.queryByRole('button', { name: /pagar/i }),
        ).not.toBeInTheDocument();
        expect(mockedCheckout).not.toHaveBeenCalled();
      },
    );

    /** El aviso de un fallo es el `ErrorAlert` de la tarjeta, no una falsa "falta de ofertas". */
    it('si la consulta falló queda deshabilitado sin decir que el plan no tiene oferta', () => {
      renderWithProviders(
        <CreditPurchaseDialog
          creditType="document"
          offer={null}
          status="error"
        />,
      );

      expect(triggerButton()).toBeDisabled();
      expect(
        screen.queryByText(translate(CREDIT_PURCHASE_TEXTS.document.unavailableMessage)),
      ).not.toBeInTheDocument();
    });

    it('con oferta queda habilitado y abre el formulario con los textos de documentos', async () => {
      renderWithProviders(<DocumentPurchase />);

      expect(triggerButton()).toBeEnabled();
      await openDialog();

      expect(
        screen.getByRole('heading', { name: 'Comprar documentos' }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(translate(CREDIT_PURCHASE_TEXTS.document.dialogDescription)),
      ).toBeInTheDocument();
      expect(summary().getByText(/1 documento ×/)).toBeInTheDocument();
    });
  });

  /** Mismas reglas de cantidad para firmas biométricas, con sus propios mensajes. */
  describe('validación de cantidad en firmas biométricas', () => {
    it.each([
      ['cero', '0', 'Debes seleccionar al menos una firma biométrica.'],
      [
        'mayor al máximo',
        '101',
        'Puedes comprar máximo 100 firmas biométricas.',
      ],
      ['decimal', '2.5', 'La cantidad debe ser un número entero.'],
    ])(
      'con una cantidad %s muestra el error y no crea Checkout',
      async (_caso, value, message) => {
        renderWithProviders(
          <CreditPurchaseDialog
            creditType="biometric"
            offer={BIOMETRIC_OFFER}
            status="ready"
          />,
        );
        await userEvent.click(biometricTrigger());

        setQuantity(value);

        expect(await screen.findByText(message)).toBeInTheDocument();
        expect(payButton()).toBeDisabled();
        expect(mockedCheckout).not.toHaveBeenCalled();
      },
    );

    it('recalcula las firmas biométricas a recibir según la cantidad', async () => {
      renderWithProviders(
        <CreditPurchaseDialog
          creditType="biometric"
          offer={BIOMETRIC_OFFER}
          status="ready"
        />,
      );
      await userEvent.click(biometricTrigger());

      setQuantity('3');

      expect(summary().getByText('30 firmas biométricas')).toBeInTheDocument();
      expect(summary().getAllByText('$897.00')).toHaveLength(2);
    });
  });
});

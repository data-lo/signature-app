import { translate } from '@/lib/i18n/global-translator';
import { CREDIT_PURCHASE_TEXTS } from '../_utils/purchase-labels';
import type { ReactNode } from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import SubscriptionStateCard, {
  CREDIT_OFFERS_ERROR_MESSAGE as CREDIT_OFFERS_ERROR_MESSAGE_KEY,
} from './SubscriptionStateCard';
import {
  cancelSubscriptionRequest,
  getCreditOffersRequest,
  resumeSubscriptionRequest,
} from '../_requests';
import type { CreditOffer } from '../_interfaces/credit-offer.interface';
import { billingAccessQueryKey } from '@/lib/hooks/useBillingAccess';
import { getBillingAccessRequest, type BillingAccess } from '@/lib/api/billing';
import { buildBillingAccess, creditsOf } from '@/lib/api/billing.fixtures';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { PermissionProvider } from '@/components/authorization/PermissionProvider';
import type { AccountKind } from '@/lib/store/types/auth-store.types';

const CREDIT_OFFERS_ERROR_MESSAGE = translate(CREDIT_OFFERS_ERROR_MESSAGE_KEY);

jest.mock('../_requests');
jest.mock('@/lib/api/billing');

const mockedRequest = getBillingAccessRequest as jest.Mock;
const mockedCancel = cancelSubscriptionRequest as jest.Mock;
const mockedResume = resumeSubscriptionRequest as jest.Mock;
const mockedOffers = getCreditOffersRequest as jest.Mock;

const DOCUMENT_OFFER: CreditOffer = {
  catalogPriceId: 'precio-doc-1',
  name: 'Documento adicional',
  quantity: 1,
  amount: 10000,
  currency: 'mxn',
  stripePriceId: 'price_doc',
};

const BIOMETRIC_OFFER: CreditOffer = {
  catalogPriceId: 'precio-bio-5',
  name: 'Paquete biométrico',
  quantity: 5,
  amount: 25000,
  currency: 'mxn',
  stripePriceId: 'price_bio',
};

const DOCUMENT_WARNING = translate(CREDIT_PURCHASE_TEXTS.document.unavailableMessage);
const BIOMETRIC_WARNING =
  translate(CREDIT_PURCHASE_TEXTS.biometric.unavailableMessage);

const PERSONAL_ACCOUNT_ID = 'cuenta-personal-1';
const ORGANIZATION_ACCOUNT_ID = 'cuenta-org-1';

let queryClient: QueryClient;

/**
 * Monta la tarjeta con `BILLING.READ` y `BILLING.MANAGE`: es el rol que ve todos sus controles,
 * que es lo que casi todas estas pruebas miran. El caso contrario —quien consulta pero no
 * administra— tiene su propia prueba al final del archivo.
 */
function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <PermissionProvider
        initialContext={{
          accountId: 'account-1',
          accountType: 'PERSONAL',
          organizationId: null,
          roleId: 'role-1',
          roleName: 'OWNER',
          permissions: ['BILLING.READ', 'BILLING.MANAGE'],
        }}
      >
        {children}
      </PermissionProvider>
    </QueryClientProvider>
  );
}

/** El mismo árbol, pero con un rol que sólo puede consultar la facturación. */
function readOnlyWrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <PermissionProvider
        initialContext={{
          accountId: 'account-1',
          accountType: 'PERSONAL',
          organizationId: null,
          roleId: 'role-member',
          roleName: 'MEMBER',
          permissions: ['BILLING.READ'],
        }}
      >
        {children}
      </PermissionProvider>
    </QueryClientProvider>
  );
}

function givenActiveAccount(
  id: string,
  accountType: AccountKind = 'PERSONAL',
  organizationId: string | null = null,
) {
  useAuthStore.setState({
    activeAccount: { id, accountType, organizationId, roleId: null },
  });
}

/**
 * Se completa con `buildBillingAccess` en vez de escribir el objeto entero en cada prueba: la
 * respuesta trae ahora acciones, límites y saldo, y repetirlos veinte veces haría que agregar un
 * campo al contrato obligara a tocar veinte literales — con el riesgo de que alguno quedara
 * describiendo una forma que el backend ya no manda.
 */
function givenSubscription(state: Partial<BillingAccess>) {
  mockedRequest.mockResolvedValue(buildBillingAccess(state));
}

describe('SubscriptionStateCard', () => {
  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    mockedRequest.mockReset();
    mockedCancel.mockReset();
    mockedResume.mockReset();
    mockedOffers.mockReset();
    mockedOffers.mockResolvedValue({ document: null, biometric: null });
    mockedCancel.mockResolvedValue({
      status: 'ACTIVE',
      planType: 'plus',
      cancelAtPeriodEnd: true,
      currentPeriodEnd: '2030-02-01T00:00:00.000Z',
    });
    mockedResume.mockResolvedValue({
      status: 'ACTIVE',
      planType: 'plus',
      cancelAtPeriodEnd: false,
      currentPeriodEnd: '2030-02-01T00:00:00.000Z',
    });
    givenActiveAccount(PERSONAL_ACCOUNT_ID);
  });

  describe('cuenta personal', () => {
    /**
     * El caso que motiva la historia: tras `invoice.paid` el perfil queda ACTIVE y la pantalla
     * tiene que decir "Activa". Antes leía `account_subscriptions`, que el webhook mantiene por
     * compatibilidad pero no refleja la activación, y seguía mostrando la suscripción inactiva.
     */
    it('muestra ACTIVE como suscripción activa, con su plan y su periodo', async () => {
      givenSubscription({
        hasActiveSubscription: true,
        currentPlanType: 'plus',
        status: 'ACTIVE',
        cancelAtPeriodEnd: false,
        currentPeriodStart: '2030-01-01T00:00:00.000Z',
        currentPeriodEnd: '2030-02-01T00:00:00.000Z',
      });

      render(<SubscriptionStateCard />, { wrapper });

      await waitFor(() =>
        expect(screen.getByText(/plan plus/i)).toBeInTheDocument(),
      );
      expect(screen.getByText(/está al corriente/i)).toBeInTheDocument();
      expect(screen.getByText(/periodo vigente hasta/i)).toBeInTheDocument();
    });
  });

  describe('organización', () => {
    /**
     * La tarjeta no distingue el tipo de cuenta: el backend ya resolvió el propietario a partir
     * del `X-Account-Id`. Lo que se comprueba es que pinta lo que llega para la organización
     * activa, no un estado personal heredado.
     */
    it('muestra el plan de la organización activa', async () => {
      givenActiveAccount(ORGANIZATION_ACCOUNT_ID, 'ORGANIZATION', 'org-1');
      givenSubscription({
        hasActiveSubscription: true,
        currentPlanType: 'premium',
        status: 'ACTIVE',
        cancelAtPeriodEnd: false,
        currentPeriodStart: null,
        currentPeriodEnd: null,
      });

      render(<SubscriptionStateCard />, { wrapper });

      await waitFor(() =>
        expect(screen.getByText(/plan premium/i)).toBeInTheDocument(),
      );
    });
  });

  /**
   * El estado con el que llega TODA cuenta recién creada, desde que el alta deja su perfil
   * gratuito. Es el caso más común de esta pantalla, no un borde.
   */
  describe('plan gratuito', () => {
    it('lo presenta como el plan vigente, no como uno caducado', async () => {
      givenSubscription({
        hasActiveSubscription: false,
        currentPlanType: 'free',
        status: 'FREE',
        cancelAtPeriodEnd: false,
        currentPeriodStart: null,
        currentPeriodEnd: null,
      });

      render(<SubscriptionStateCard />, { wrapper });

      await waitFor(() =>
        expect(screen.getByText('Plan gratuito')).toBeInTheDocument(),
      );
      /**
       * Lo que esta prueba impide: el plan gratuito comparte `hasActiveSubscription: false` con
       * un plan de pago caducado, y caer en ese texto le diría a quien acaba de registrarse que
       * su plan no habilita nada.
       */
      expect(
        screen.queryByText(/todavía no habilita la firma/i),
      ).not.toBeInTheDocument();
      expect(screen.getByRole('link', { name: /ver planes/i })).toHaveAttribute(
        'href',
        '/dashboard/plans',
      );
    });

    /**
     * Una organización comparte un solo perfil, así que su plan gratuito se ve igual: la tarjeta
     * no distingue el tipo de cuenta, el backend ya resolvió el propietario.
     */
    it('se ve igual en una cuenta de organización', async () => {
      givenActiveAccount(ORGANIZATION_ACCOUNT_ID, 'ORGANIZATION', 'org-1');
      givenSubscription({
        hasActiveSubscription: false,
        currentPlanType: 'free',
        status: 'FREE',
        cancelAtPeriodEnd: false,
        currentPeriodStart: null,
        currentPeriodEnd: null,
      });

      render(<SubscriptionStateCard />, { wrapper });

      await waitFor(() =>
        expect(screen.getByText('Plan gratuito')).toBeInTheDocument(),
      );
    });
  });

  describe('perfil inexistente', () => {
    it('invita a contratar cuando la cuenta nunca ha pagado', async () => {
      givenSubscription({
        hasActiveSubscription: false,
        currentPlanType: null,
        status: null,
        cancelAtPeriodEnd: false,
        currentPeriodStart: null,
        currentPeriodEnd: null,
      });

      render(<SubscriptionStateCard />, { wrapper });

      await waitFor(() =>
        expect(screen.getByText(/sin suscripción activa/i)).toBeInTheDocument(),
      );
      expect(screen.getByRole('link', { name: /ver planes/i })).toHaveAttribute(
        'href',
        '/dashboard/plans',
      );
    });
  });

  describe('cancelación de la suscripción', () => {
    /**
     * Las dos condiciones de la historia: hay suscripción activa y todavía se renueva. Sólo
     * entonces tiene sentido ofrecer la baja.
     */
    it('ofrece cancelar una suscripción activa que se renueva', async () => {
      givenSubscription({
        hasActiveSubscription: true,
        currentPlanType: 'plus',
        status: 'ACTIVE',
        cancelAtPeriodEnd: false,
        currentPeriodStart: '2030-01-01T00:00:00.000Z',
        currentPeriodEnd: '2030-02-01T00:00:00.000Z',
      });

      render(<SubscriptionStateCard />, { wrapper });

      await waitFor(() =>
        expect(
          screen.getByRole('button', { name: /cancelar suscripción/i }),
        ).toBeInTheDocument(),
      );
    });

    /**
     * Con la baja ya programada el botón desaparece: la suscripción sigue ACTIVE, así que sin
     * esta regla se volvería a ofrecer un clic que el backend rechaza con 409.
     */
    it('oculta el botón cuando la cancelación ya está programada', async () => {
      givenSubscription({
        hasActiveSubscription: true,
        currentPlanType: 'plus',
        status: 'ACTIVE',
        cancelAtPeriodEnd: true,
        currentPeriodStart: '2030-01-01T00:00:00.000Z',
        currentPeriodEnd: '2030-02-01T00:00:00.000Z',
      });

      render(<SubscriptionStateCard />, { wrapper });

      await waitFor(() =>
        expect(
          screen.getByText(/no se renovará automáticamente/i),
        ).toBeInTheDocument(),
      );
      expect(
        screen.queryByRole('button', { name: /cancelar suscripción/i }),
      ).not.toBeInTheDocument();
    });

    /**
     * La fecha esperada se calcula con el mismo formateo en vez de escribirse a mano: el periodo
     * llega en UTC y se muestra en la zona del navegador, así que un literal ataría la prueba a la
     * zona horaria de quien la corra —`2030-02-01T00:00:00Z` es el 31 de enero en México—.
     */
    it('anuncia hasta cuándo seguirá activa', async () => {
      givenSubscription({
        hasActiveSubscription: true,
        currentPlanType: 'plus',
        status: 'ACTIVE',
        cancelAtPeriodEnd: true,
        currentPeriodStart: '2030-01-01T00:00:00.000Z',
        currentPeriodEnd: '2030-02-01T00:00:00.000Z',
      });

      const fecha = new Date('2030-02-01T00:00:00.000Z').toLocaleDateString(
        'es-MX',
        { dateStyle: 'long' },
      );

      render(<SubscriptionStateCard />, { wrapper });

      await waitFor(() =>
        expect(
          screen.getByText(
            `Tu suscripción seguirá activa hasta el ${fecha}. No se renovará automáticamente.`,
          ),
        ).toBeInTheDocument(),
      );
    });

    /**
     * `CreateSubscriptionCheckoutUseCase` rechaza con 409 cualquier checkout sobre un perfil
     * ACTIVE, y uno con la baja programada lo sigue estando: ofrecer "Ver planes" ahí mandaría al
     * usuario a un error.
     */
    it('no ofrece contratar mientras la suscripción siga activa', async () => {
      givenSubscription({
        hasActiveSubscription: true,
        currentPlanType: 'plus',
        status: 'ACTIVE',
        cancelAtPeriodEnd: true,
        currentPeriodStart: null,
        currentPeriodEnd: null,
      });

      render(<SubscriptionStateCard />, { wrapper });

      await waitFor(() =>
        expect(
          screen.getByText(/no se renovará automáticamente/i),
        ).toBeInTheDocument(),
      );
      expect(
        screen.queryByRole('link', { name: /ver planes/i }),
      ).not.toBeInTheDocument();
    });

    /** Sin fecha registrada se dice lo mismo sin inventarse un día. */
    it('anuncia el término sin fecha cuando el periodo no la trae', async () => {
      givenSubscription({
        hasActiveSubscription: true,
        currentPlanType: 'plus',
        status: 'ACTIVE',
        cancelAtPeriodEnd: true,
        currentPeriodStart: null,
        currentPeriodEnd: null,
      });

      render(<SubscriptionStateCard />, { wrapper });

      await waitFor(() =>
        expect(
          screen.getByText(/hasta el final del periodo vigente/i),
        ).toBeInTheDocument(),
      );
    });
  });

  describe('operar sobre la renovación', () => {
    const ACTIVA = {
      hasActiveSubscription: true,
      currentPlanType: 'plus',
      status: 'ACTIVE',
      currentPeriodStart: '2030-01-01T00:00:00.000Z',
      currentPeriodEnd: '2030-02-01T00:00:00.000Z',
    } as const;

    async function confirmarCancelacion() {
      const user = userEvent.setup();
      await user.click(
        await screen.findByRole('button', { name: /cancelar suscripción/i }),
      );
      await user.click(
        await screen.findByRole('button', { name: /confirmar cancelación/i }),
      );
      return user;
    }

    it('programa la baja al confirmar el modal', async () => {
      givenSubscription({ ...ACTIVA, cancelAtPeriodEnd: false });
      render(<SubscriptionStateCard />, { wrapper });

      await confirmarCancelacion();

      await waitFor(() => expect(mockedCancel).toHaveBeenCalledTimes(1));
    });

    /**
     * Una sola consulta describe el perfil y la comparte todo el árbol, así que refrescarla pone
     * al día la tarjeta y el estado global a la vez. Va con la cuenta en la llave para no tirar
     * lo consultado en la otra cuenta del mismo usuario.
     */
    it('refresca el estado comercial de la cuenta activa', async () => {
      const invalidate = jest.spyOn(queryClient, 'invalidateQueries');
      givenSubscription({ ...ACTIVA, cancelAtPeriodEnd: false });
      render(<SubscriptionStateCard />, { wrapper });

      await confirmarCancelacion();

      await waitFor(() =>
        expect(invalidate).toHaveBeenCalledWith({
          queryKey: billingAccessQueryKey(PERSONAL_ACCOUNT_ID),
        }),
      );
    });

    /**
     * El modal se cierra al confirmar, así que un fallo del proveedor no tiene dónde contarse si
     * no es acá. Sin esto el usuario creería haber cancelado.
     */
    it('muestra en la tarjeta el fallo del proveedor', async () => {
      mockedCancel.mockRejectedValue({
        response: {
          status: 502,
          data: { message: 'El proveedor de pagos no está disponible.' },
        },
      });
      givenSubscription({ ...ACTIVA, cancelAtPeriodEnd: false });
      render(<SubscriptionStateCard />, { wrapper });

      await confirmarCancelacion();

      expect(
        await screen.findByText(/el proveedor de pagos no está disponible/i),
      ).toBeInTheDocument();
    });

    /** El 409 de "ya estaba cancelada" se cuenta con el mensaje del backend, no como avería. */
    it('muestra el conflicto cuando la baja ya estaba programada', async () => {
      mockedCancel.mockRejectedValue({
        response: {
          status: 409,
          data: {
            message:
              'La cancelación de tu suscripción ya está programada para el final del periodo vigente.',
          },
        },
      });
      givenSubscription({ ...ACTIVA, cancelAtPeriodEnd: false });
      render(<SubscriptionStateCard />, { wrapper });

      await confirmarCancelacion();

      expect(
        await screen.findByText(
          /ya está programada para el final del periodo/i,
        ),
      ).toBeInTheDocument();
    });

    /**
     * El camino de vuelta: sin él, quien programa la baja se queda sin ninguna acción -no puede
     * cancelar ni contratar- y deshacerlo exigiría entrar al Dashboard de Stripe.
     */
    it('ofrece reanudar cuando la baja está programada', async () => {
      givenSubscription({ ...ACTIVA, cancelAtPeriodEnd: true });
      render(<SubscriptionStateCard />, { wrapper });

      const user = userEvent.setup();
      await user.click(
        await screen.findByRole('button', { name: /reanudar suscripción/i }),
      );

      await waitFor(() => expect(mockedResume).toHaveBeenCalledTimes(1));
    });

    /** Reanudar no le quita nada al usuario y se puede volver a cancelar: no lleva modal. */
    it('reanuda sin pedir confirmación', async () => {
      givenSubscription({ ...ACTIVA, cancelAtPeriodEnd: true });
      render(<SubscriptionStateCard />, { wrapper });

      const user = userEvent.setup();
      await user.click(
        await screen.findByRole('button', { name: /reanudar suscripción/i }),
      );

      expect(
        screen.queryByRole('heading', { name: /¿cancelar tu suscripción\?/i }),
      ).not.toBeInTheDocument();
    });

    it('no ofrece reanudar una suscripción que ya se renueva', async () => {
      givenSubscription({ ...ACTIVA, cancelAtPeriodEnd: false });
      render(<SubscriptionStateCard />, { wrapper });

      await waitFor(() =>
        expect(
          screen.getByRole('button', { name: /cancelar suscripción/i }),
        ).toBeInTheDocument(),
      );
      expect(
        screen.queryByRole('button', { name: /reanudar suscripción/i }),
      ).not.toBeInTheDocument();
    });

    it('informa mientras la operación está en curso', async () => {
      let resolver: (value: unknown) => void = () => undefined;
      mockedResume.mockReturnValue(
        new Promise((resolve) => {
          resolver = resolve;
        }),
      );
      givenSubscription({ ...ACTIVA, cancelAtPeriodEnd: true });
      render(<SubscriptionStateCard />, { wrapper });

      const user = userEvent.setup();
      const boton = await screen.findByRole('button', {
        name: /reanudar suscripción/i,
      });
      await user.click(boton);

      expect(
        await screen.findByText(/reanudando tu suscripción/i),
      ).toBeInTheDocument();
      expect(boton).toBeDisabled();

      resolver({ cancelAtPeriodEnd: false });
    });
  });

  describe('saldo de documentos', () => {
    it.each(['FREE', 'ACTIVE'] as const)('no muestra etiquetas de beneficios en la tarjeta del plan %s', async (status) => {
      givenSubscription({
        status,
        hasActiveSubscription: status === 'ACTIVE',
        currentPlanType: status === 'FREE' ? 'free' : 'premium',
        limits: { documentsIncludedPerPeriod: 60, maxOrganizationMembers: null },
        actions: { ...buildBillingAccess().actions, preApproval: true, prioritySupport: true },
      });
      render(<SubscriptionStateCard />, { wrapper });
      await screen.findByText('Plan actual');
      expect(screen.queryByText('60 documentos incluidos por periodo')).not.toBeInTheDocument();
      expect(screen.queryByText(/soporte preferente/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/aprobación previa/i)).not.toBeInTheDocument();
      expect(screen.queryByText('Firma Grafo y e.firma')).not.toBeInTheDocument();
    });
    it('muestra el saldo disponible y el tope incluido por periodo', async () => {
      givenSubscription({
        hasActiveSubscription: true,
        currentPlanType: 'premium',
        status: 'ACTIVE',
        credits: creditsOf(18),
        limits: {
          documentsIncludedPerPeriod: 60,
          maxOrganizationMembers: null,
        },
      });

      render(<SubscriptionStateCard />, { wrapper });

      expect(
        await screen.findByText(/de 60 incluidos por periodo/i),
      ).toBeInTheDocument();
      expect(screen.getByText('18')).toBeInTheDocument();
    });

    /**
     * Un tope nulo significa "no lo fija el plan" —se negocia por contrato—, así que se calla en
     * vez de inventar un número: anunciar un límite que no existe es peor que no anunciar ninguno.
     */
    it('no anuncia tope cuando el plan no lo fija', async () => {
      givenSubscription({
        hasActiveSubscription: true,
        currentPlanType: 'enterprise',
        status: 'ACTIVE',
        credits: creditsOf(5),
        limits: {
          documentsIncludedPerPeriod: null,
          maxOrganizationMembers: null,
        },
      });

      render(<SubscriptionStateCard />, { wrapper });

      expect(
        await screen.findByText(/documentos disponibles/i),
      ).toBeInTheDocument();
      expect(
        screen.queryByText(/incluidos por periodo/i),
      ).not.toBeInTheDocument();
    });

    it('también lo muestra en el plan gratuito', async () => {
      givenSubscription({
        hasActiveSubscription: false,
        currentPlanType: 'free',
        status: 'FREE',
        credits: creditsOf(3),
      });

      render(<SubscriptionStateCard />, { wrapper });

      await waitFor(() =>
        expect(screen.getByText('Plan gratuito')).toBeInTheDocument(),
      );
      expect(screen.getByText('3')).toBeInTheDocument();
    });
  });

  describe('saldo de firmas biométricas', () => {
    it('muestra los créditos biométricos disponibles debajo de los documentos', async () => {
      givenSubscription({
        hasActiveSubscription: true,
        currentPlanType: 'premium',
        status: 'ACTIVE',
        credits: creditsOf(18, 7),
      });

      render(<SubscriptionStateCard />, { wrapper });

      expect(
        await screen.findByText(/firmas biométricas disponibles/i),
      ).toBeInTheDocument();
      expect(screen.getByText('7')).toBeInTheDocument();
    });

    it('también los muestra en el plan gratuito', async () => {
      givenSubscription({
        hasActiveSubscription: false,
        currentPlanType: 'free',
        status: 'FREE',
        credits: creditsOf(3, 2),
      });

      render(<SubscriptionStateCard />, { wrapper });

      await screen.findByText('Plan gratuito');
      expect(
        screen.getByText(/firmas biométricas disponibles/i),
      ).toBeInTheDocument();
      expect(screen.getByText('2')).toBeInTheDocument();
    });

    /** Sin la capacidad en el plan y sin saldo, el renglón no le dice nada útil. */
    it('se calla si el plan no incluye la firma biométrica y no hay saldo', async () => {
      givenSubscription({
        credits: creditsOf(18, 0),
        actions: {
          ...buildBillingAccess().actions,
          graphSignatureBiometrics: false,
        },
      });

      render(<SubscriptionStateCard />, { wrapper });

      await screen.findByText(/documentos disponibles/i);
      expect(
        screen.queryByText(/firmas biométricas disponibles/i),
      ).not.toBeInTheDocument();
    });

    it('muestra el saldo comprado aunque el plan ya no incluya la firma biométrica', async () => {
      givenSubscription({
        credits: creditsOf(18, 4),
        actions: {
          ...buildBillingAccess().actions,
          graphSignatureBiometrics: false,
        },
      });

      render(<SubscriptionStateCard />, { wrapper });

      expect(
        await screen.findByText(/firmas biométricas disponibles/i),
      ).toBeInTheDocument();
      expect(screen.getByText('4')).toBeInTheDocument();
    });

    /** El ejemplo del contrato: `credits.document.available` y `credits.biometric.available`. */
    it('muestra ambos saldos de credits, uno debajo del otro', async () => {
      givenSubscription({ credits: creditsOf(12, 8) });

      render(<SubscriptionStateCard />, { wrapper });

      const saldo = await screen.findByRole('region', {
        name: /saldo disponible/i,
      });
      expect(saldo).toHaveTextContent('12Documentos disponibles');
      expect(
        screen.getByText(/firmas biométricas disponibles/i),
      ).toHaveTextContent('Firmas biométricas disponibles: 8');
    });
  });

  describe('estados que no habilitan', () => {
    it.each([
      ['INCOMPLETE', /pendiente de confirmación/i],
      ['PAST_DUE', /pago pendiente/i],
      ['CANCELED', /^cancelado$/i],
    ] as const)('rotula %s sin darlo por vigente', async (status, rotulo) => {
      givenSubscription({
        hasActiveSubscription: false,
        currentPlanType: 'basic',
        status,
        cancelAtPeriodEnd: false,
        currentPeriodStart: null,
        currentPeriodEnd: null,
      });

      render(<SubscriptionStateCard />, { wrapper });

      await waitFor(() => expect(screen.getByText(rotulo)).toBeInTheDocument());
      expect(
        screen.getByText(/todavía no habilita la firma/i),
      ).toBeInTheDocument();
    });
  });

  describe('mientras carga o falla', () => {
    it('avisa que está cargando', () => {
      mockedRequest.mockReturnValue(new Promise(() => {}));

      render(<SubscriptionStateCard />, { wrapper });

      expect(screen.getByRole('status', { name: 'Cargando' }).querySelector('[data-slot="skeleton"]')).toBeInTheDocument();
    });

    it('avisa del fallo sin inventar un estado', async () => {
      mockedRequest.mockRejectedValue(new Error('boom'));

      render(<SubscriptionStateCard />, { wrapper });

      await waitFor(() =>
        expect(
          screen.getByText(/no se pudo cargar el estado/i),
        ).toBeInTheDocument(),
      );
    });
  });
});

/**
 * Compra de documentos y de firmas biométricas como acciones independientes, cada una con la oferta
 * de su tipo que devuelve `GET /payments/credit-offers`.
 */
describe('compra de créditos', () => {
  const documentButton = () =>
    screen.getByRole('button', { name: /comprar documentos/i });
  const biometricButton = () =>
    screen.getByRole('button', { name: /comprar firmas biométricas/i });

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    mockedRequest.mockReset();
    mockedOffers.mockReset();
    givenActiveAccount(PERSONAL_ACCOUNT_ID);
    // Plan con firma biométrica: se ven los dos saldos y sus dos botones.
    givenSubscription({
      hasActiveSubscription: true,
      currentPlanType: 'premium',
      status: 'ACTIVE',
      credits: creditsOf(18, 7),
    });
  });

  async function renderCard() {
    render(<SubscriptionStateCard />, { wrapper });
    await screen.findByRole('region', { name: /saldo disponible/i });
  }

  it('mientras cargan las ofertas, las dos acciones quedan deshabilitadas', async () => {
    mockedOffers.mockReturnValue(new Promise(() => {}));

    await renderCard();

    expect(documentButton()).toBeDisabled();
    expect(biometricButton()).toBeDisabled();
    expect(screen.queryByText(DOCUMENT_WARNING)).not.toBeInTheDocument();
    expect(screen.queryByText(BIOMETRIC_WARNING)).not.toBeInTheDocument();
    expect(
      screen.queryByText(CREDIT_OFFERS_ERROR_MESSAGE),
    ).not.toBeInTheDocument();
  });

  it('con ambas ofertas, los dos botones se habilitan y cada uno abre su oferta', async () => {
    mockedOffers.mockResolvedValue({
      document: DOCUMENT_OFFER,
      biometric: BIOMETRIC_OFFER,
    });

    await renderCard();

    await waitFor(() => expect(documentButton()).toBeEnabled());
    expect(biometricButton()).toBeEnabled();
    expect(screen.queryByText(DOCUMENT_WARNING)).not.toBeInTheDocument();
    expect(screen.queryByText(BIOMETRIC_WARNING)).not.toBeInTheDocument();

    await userEvent.click(biometricButton());
    const summary = within(
      await screen.findByLabelText('Resumen de la compra'),
    );
    expect(screen.getByText(/Paquete biométrico · 5 firmas biométricas/i)).toBeInTheDocument();
    expect(summary.getByText('5 firmas biométricas')).toBeInTheDocument();
    expect(screen.queryByText('Documento adicional')).not.toBeInTheDocument();
  });

  it('el botón de documentos abre su oferta y su resumen habla de documentos', async () => {
    mockedOffers.mockResolvedValue({
      document: DOCUMENT_OFFER,
      biometric: BIOMETRIC_OFFER,
    });

    await renderCard();
    await waitFor(() => expect(documentButton()).toBeEnabled());
    await userEvent.click(documentButton());

    const summary = within(
      await screen.findByLabelText('Resumen de la compra'),
    );
    expect(summary.getByText(/1 documento ×/i)).toBeInTheDocument();
    expect(screen.queryByText('Paquete biométrico')).not.toBeInTheDocument();
  });

  it('si sólo falta la oferta biométrica, sólo su botón se deshabilita con su advertencia', async () => {
    mockedOffers.mockResolvedValue({
      document: DOCUMENT_OFFER,
      biometric: null,
    });

    await renderCard();

    await waitFor(() => expect(documentButton()).toBeEnabled());
    expect(biometricButton()).toBeDisabled();
    expect(screen.getByText(BIOMETRIC_WARNING)).toHaveClass('sr-only');
    expect(screen.queryByText(DOCUMENT_WARNING)).not.toBeInTheDocument();
  });

  it('si sólo falta la oferta de documentos, sólo su botón se deshabilita con su advertencia', async () => {
    mockedOffers.mockResolvedValue({
      document: null,
      biometric: BIOMETRIC_OFFER,
    });

    await renderCard();

    await waitFor(() => expect(biometricButton()).toBeEnabled());
    expect(documentButton()).toBeDisabled();
    expect(screen.getByText(DOCUMENT_WARNING)).toHaveClass('sr-only');
    expect(screen.queryByText(BIOMETRIC_WARNING)).not.toBeInTheDocument();
  });

  it('sin ofertas, los dos botones se deshabilitan y se muestran las dos advertencias', async () => {
    mockedOffers.mockResolvedValue({ document: null, biometric: null });

    await renderCard();

    expect(await screen.findByText(DOCUMENT_WARNING)).toHaveClass('sr-only');
    expect(screen.getByText(BIOMETRIC_WARNING)).toHaveClass('sr-only');
    expect(documentButton()).toBeDisabled();
    expect(biometricButton()).toBeDisabled();
    expect(
      screen.queryByText(CREDIT_OFFERS_ERROR_MESSAGE),
    ).not.toBeInTheDocument();
  });

  /** Una falla de consulta no es "este plan no vende esto": se dice con el componente de error. */
  it('si falla la consulta, muestra el componente de error y no las advertencias de plan', async () => {
    mockedOffers.mockRejectedValue(new Error('servicio caído'));

    await renderCard();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      CREDIT_OFFERS_ERROR_MESSAGE,
    );
    expect(documentButton()).toBeDisabled();
    expect(biometricButton()).toBeDisabled();
    expect(screen.queryByText(DOCUMENT_WARNING)).not.toBeInTheDocument();
    expect(screen.queryByText(BIOMETRIC_WARNING)).not.toBeInTheDocument();
  });

  it('sin BILLING.MANAGE no consulta ofertas ni muestra botones de compra', async () => {
    render(<SubscriptionStateCard />, { wrapper: readOnlyWrapper });
    await screen.findByRole('region', { name: /saldo disponible/i });

    expect(mockedOffers).not.toHaveBeenCalled();
    expect(
      screen.queryByRole('button', { name: /comprar/i }),
    ).not.toBeInTheDocument();
  });
});

/**
 * El criterio de la historia: `BILLING.READ` sin `BILLING.MANAGE` deja consultar la pantalla pero
 * no administrar el plan. Que el botón no esté no es lo que protege nada —el endpoint vuelve a
 * exigir el permiso—; lo que evita es ofrecer una acción que va a responder 403.
 */
describe('sin BILLING.MANAGE', () => {
  it('muestra el estado del plan pero no ofrece administrarlo', async () => {
    givenActiveAccount('account-1');
    mockedRequest.mockResolvedValue(
      buildBillingAccess({
        currentPlanType: 'plus',
        hasActiveSubscription: true,
        status: 'ACTIVE',
      }),
    );

    render(<SubscriptionStateCard />, { wrapper: readOnlyWrapper });

    expect(await screen.findByText(/plan plus/i)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /cancelar suscripción/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /comprar documentos/i }),
    ).not.toBeInTheDocument();
  });
});

/**
 * Rediseño de la pantalla: jerarquía entre plan, saldo y acciones, con los dos tipos de compra
 * presentados con la misma prioridad y rótulos en sentence case.
 */
describe('jerarquía de la tarjeta', () => {
  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    mockedRequest.mockReset();
    givenActiveAccount(PERSONAL_ACCOUNT_ID);
  });

  /** Si el elemento lleva el relleno de marca de la variante predeterminada (clase exacta). */
  function isPrimary(element: HTMLElement): boolean {
    return element.className.split(/\s+/).includes('bg-[#2E4D8D]');
  }

  /** Botones y enlaces con aspecto de acción primaria (variante predeterminada). */
  function primaryActions(): HTMLElement[] {
    return [
      ...screen.queryAllByRole('button'),
      ...screen.queryAllByRole('link'),
    ].filter(isPrimary);
  }

  it('el plan gratuito usa el título, la descripción y el estado del diseño', async () => {
    givenSubscription({ status: 'FREE', credits: creditsOf(76, 0) });

    render(<SubscriptionStateCard />, { wrapper });

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Plan gratuito' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Ideal para comenzar a firmar documentos. Compra documentos adicionales o explora otros planes cuando lo necesites.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Activo')).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: /saldo disponible/i }),
    ).toHaveTextContent('76');
    expect(
      screen.getByText('La compra de documentos no modifica tu suscripción.'),
    ).toBeInTheDocument();
  });

  it('en el plan gratuito "Ver planes" es primaria y lleva a /dashboard/plans', async () => {
    givenSubscription({ status: 'FREE' });

    render(<SubscriptionStateCard />, { wrapper });

    const verPlanes = await screen.findByRole('link', { name: 'Ver planes' });
    expect(verPlanes).toHaveAttribute('href', '/dashboard/plans');
    expect(isPrimary(verPlanes)).toBe(true);
    expect(primaryActions()).toEqual([verPlanes]);
  });

  it('con baja programada "Reanudar suscripción" no compite con la primaria', async () => {
    givenSubscription({
      status: 'ACTIVE',
      currentPlanType: 'plus',
      hasActiveSubscription: true,
      cancelAtPeriodEnd: true,
    });

    render(<SubscriptionStateCard />, { wrapper });

    const reanudar = await screen.findByRole('button', {
      name: 'Reanudar suscripción',
    });
    expect(isPrimary(reanudar)).toBe(false);
    expect(screen.getByText('Cancelación programada')).toBeInTheDocument();
  });

  it.each([
    ['FREE', { status: 'FREE' }],
    [
      'ACTIVE',
      {
        status: 'ACTIVE',
        currentPlanType: 'plus',
        hasActiveSubscription: true,
      },
    ],
    [
      'CANCELED',
      {
        status: 'CANCELED',
        currentPlanType: 'plus',
        hasActiveSubscription: false,
      },
    ],
  ] as const)('en %s las compras de créditos son secundarias', async (_, state) => {
    givenSubscription(state as Partial<BillingAccess>);

    render(<SubscriptionStateCard />, { wrapper });

    const purchases = await screen.findAllByRole('button', { name: /comprar (documentos|firmas biométricas)/i });
    expect(purchases).toHaveLength(2);
    for (const action of purchases) {
      expect(action).toHaveAttribute('data-variant', 'soft');
    }
    const active = state.status === 'ACTIVE';
    const plans = screen.getByRole('link', { name: active ? 'Cambiar plan' : 'Ver planes' });
    expect(isPrimary(plans)).toBe(!active);
    expect(primaryActions()).toHaveLength(active ? 0 : 1);
  });

  it('sin BILLING.MANAGE no muestra la nota de compra', async () => {
    givenSubscription({ status: 'FREE' });

    render(<SubscriptionStateCard />, { wrapper: readOnlyWrapper });

    expect(
      await screen.findByRole('link', { name: 'Ver planes' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('La compra de documentos no modifica tu suscripción.'),
    ).not.toBeInTheDocument();
  });
});

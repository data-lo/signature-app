import { translate } from '@/lib/i18n/global-translator';
import userEvent from '@testing-library/user-event';
import { AxiosError, type AxiosResponse } from 'axios';
import toast from 'react-hot-toast';

import { renderWithProviders, screen, waitFor } from '@/test-utils';
import type { PermissionKey } from '@/lib/authorization/authorization.types';
import { useAuthStore } from '@/lib/store/useAuthStore';
import type { ActiveAccount } from '@/lib/store/types/auth-store.types';

import {
  createTaxDetailsRequest,
  getTaxDetailsRequest,
  updateTaxDetailsRequest,
} from '../_requests';
import type { TaxDetails } from '../_interfaces/tax-details.interface';
import {
  TAX_DETAILS_CREATED_MESSAGE as TAX_DETAILS_CREATED_MESSAGE_KEY,
  TAX_DETAILS_UPDATED_MESSAGE as TAX_DETAILS_UPDATED_MESSAGE_KEY,
} from '../_hooks/useSaveTaxDetails';
import { TAX_DETAILS_CONFLICT_MESSAGE as TAX_DETAILS_CONFLICT_MESSAGE_KEY } from '../_utils/tax-details-error';
import TaxDetailsView, {
  TAX_DETAILS_EMPTY_READ_ONLY_MESSAGE as TAX_DETAILS_EMPTY_READ_ONLY_MESSAGE_KEY,
  TAX_DETAILS_FORBIDDEN_MESSAGE as TAX_DETAILS_FORBIDDEN_MESSAGE_KEY,
  TAX_DETAILS_LOAD_ERROR_MESSAGE as TAX_DETAILS_LOAD_ERROR_MESSAGE_KEY,
} from './TaxDetailsView';

const TAX_DETAILS_CREATED_MESSAGE = translate(TAX_DETAILS_CREATED_MESSAGE_KEY);
const TAX_DETAILS_UPDATED_MESSAGE = translate(TAX_DETAILS_UPDATED_MESSAGE_KEY);
const TAX_DETAILS_CONFLICT_MESSAGE = translate(TAX_DETAILS_CONFLICT_MESSAGE_KEY);
const TAX_DETAILS_EMPTY_READ_ONLY_MESSAGE = translate(TAX_DETAILS_EMPTY_READ_ONLY_MESSAGE_KEY);
const TAX_DETAILS_FORBIDDEN_MESSAGE = translate(TAX_DETAILS_FORBIDDEN_MESSAGE_KEY);
const TAX_DETAILS_LOAD_ERROR_MESSAGE = translate(TAX_DETAILS_LOAD_ERROR_MESSAGE_KEY);

jest.mock('../_requests');
jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: { success: jest.fn(), error: jest.fn() },
}));

const mockedGet = getTaxDetailsRequest as jest.Mock;
const mockedCreate = createTaxDetailsRequest as jest.Mock;
const mockedUpdate = updateTaxDetailsRequest as jest.Mock;

const ORG_ACCOUNT: ActiveAccount = {
  id: 'org-account-1',
  accountType: 'ORGANIZATION',
  organizationId: 'org-1',
  roleId: 'role-1',
};

const READER: PermissionKey[] = ['BILLING.READ'];
const MANAGER: PermissionKey[] = ['BILLING.READ', 'BILLING.MANAGE'];

const TAX_DETAILS: TaxDetails = {
  id: 'tax-details-1',
  billingProfileId: 'billing-profile-1',
  personType: 'LEGAL_PERSON',
  legalName: 'ACME SA DE CV',
  taxId: 'ACM800101AB1',
  invoiceUsageCode: 'G03',
  taxRegimeCode: '601',
  taxPostalCode: '06600',
  createdAt: '2026-12-11T10:00:00.000Z',
  updatedAt: '2026-12-11T10:00:00.000Z',
};

type User = ReturnType<typeof userEvent.setup>;

/**
 * Elige una opción de un Select de base-ui. jsdom no dispara los PointerEvent con que se abre al
 * hacer clic; el teclado (Enter abre) y el clic en la opción sí recorren los mismos handlers.
 *
 * @param user - Sesión de userEvent.
 * @param label - Rótulo del selector.
 * @param option - Nombre accesible de la opción.
 * @returns Promesa que se cumple al elegir la opción.
 * @throws Si el selector o la opción no existen.
 * @example
 * await selectOption(user, /tipo de persona/i, 'Persona moral');
 */
async function selectOption(user: User, label: RegExp, option: string) {
  (await screen.findByRole('combobox', { name: label })).focus();
  await user.keyboard('{Enter}');
  await user.click(await screen.findByRole('option', { name: option }));
}

/**
 * Captura un juego completo y válido de datos de persona moral.
 *
 * @param user - Sesión de userEvent.
 * @returns Promesa que se cumple con el formulario lleno.
 * @throws Si algún campo no está en pantalla.
 * @example
 * await fillLegalPerson(user);
 */
async function fillLegalPerson(user: User) {
  await selectOption(user, /tipo de persona/i, 'Persona moral');
  await user.type(
    screen.getByLabelText(/razón social \/ nombre legal/i),
    '  ACME SA DE CV ',
  );
  await user.type(screen.getByLabelText(/^rfc/i), 'acm800101ab1');
  await user.type(screen.getByLabelText(/código postal fiscal/i), '06600');
  await selectOption(
    user,
    /régimen fiscal/i,
    '601 — General de Ley Personas Morales',
  );
  await selectOption(user, /uso de cfdi/i, 'G03 — Gastos en general');
}

/**
 * Arma un error de Axios como lo respondería signature-server.
 *
 * @param status - Código HTTP.
 * @param message - Campo `message` del cuerpo.
 * @returns El error.
 * @throws Nunca lanza.
 * @example
 * httpError(409, 'Ya existen datos fiscales');
 */
function httpError(status: number, message: string | string[]): AxiosError {
  return new AxiosError(String(status), String(status), undefined, undefined, {
    status,
    data: { statusCode: status, message },
  } as AxiosResponse);
}

describe('TaxDetailsView', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({ activeAccount: ORG_ACCOUNT });
  });

  describe('permisos y estados de carga', () => {
    it('sin BILLING.READ no consulta nada y lo explica', () => {
      renderWithProviders(<TaxDetailsView />);

      expect(
        screen.getByText(TAX_DETAILS_FORBIDDEN_MESSAGE),
      ).toBeInTheDocument();
      expect(mockedGet).not.toHaveBeenCalled();
    });

    it('muestra el estado de carga mientras llegan los datos', () => {
      mockedGet.mockReturnValue(new Promise(() => {}));

      renderWithProviders(<TaxDetailsView />, { permissions: READER });

      expect(screen.getByRole('status')).toHaveTextContent(
        'Cargando los datos fiscales...',
      );
    });

    it('si la carga falla lo dice con un mensaje comprensible', async () => {
      mockedGet.mockRejectedValue(httpError(500, 'boom'));

      renderWithProviders(<TaxDetailsView />, { permissions: READER });

      expect(await screen.findByRole('alert')).toHaveTextContent(
        TAX_DETAILS_LOAD_ERROR_MESSAGE,
      );
    });
  });

  describe('sólo con BILLING.READ', () => {
    it('sin datos registrados avisa y no ofrece el formulario', async () => {
      mockedGet.mockResolvedValue(null);

      renderWithProviders(<TaxDetailsView />, { permissions: READER });

      expect(
        await screen.findByText(TAX_DETAILS_EMPTY_READ_ONLY_MESSAGE),
      ).toBeInTheDocument();
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    it('muestra los datos existentes en modo de solo lectura', async () => {
      mockedGet.mockResolvedValue(TAX_DETAILS);

      renderWithProviders(<TaxDetailsView />, { permissions: READER });

      const legalName = await screen.findByLabelText(
        /razón social \/ nombre legal/i,
      );
      expect(legalName).toHaveValue('ACME SA DE CV');
      expect(legalName).toBeDisabled();
      expect(screen.getByLabelText(/tipo de persona/i)).toHaveValue(
        'Persona moral',
      );
      expect(screen.getByLabelText(/régimen fiscal/i)).toHaveValue(
        '601 — General de Ley Personas Morales',
      );
      expect(screen.getByLabelText(/uso de cfdi/i)).toHaveValue(
        'G03 — Gastos en general',
      );
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
      expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    });
  });

  describe('con BILLING.MANAGE', () => {
    it('sin datos registrados muestra el formulario vacío y crea con POST', async () => {
      const user = userEvent.setup();
      mockedGet.mockResolvedValue(null);
      mockedCreate.mockResolvedValue(TAX_DETAILS);

      renderWithProviders(<TaxDetailsView />, { permissions: MANAGER });

      expect(
        await screen.findByRole('combobox', { name: /régimen fiscal/i }),
      ).toBeDisabled();
      expect(
        screen.getAllByText('Elige primero el tipo de persona.'),
      ).toHaveLength(2);

      await fillLegalPerson(user);
      await user.click(
        screen.getByRole('button', { name: 'Guardar datos fiscales' }),
      );

      await waitFor(() =>
        expect(toast.success).toHaveBeenCalledWith(TAX_DETAILS_CREATED_MESSAGE),
      );
      expect(mockedCreate).toHaveBeenCalledWith({
        personType: 'LEGAL_PERSON',
        legalName: 'ACME SA DE CV',
        taxId: 'ACM800101AB1',
        invoiceUsageCode: 'G03',
        taxRegimeCode: '601',
        taxPostalCode: '06600',
      });
      expect(mockedUpdate).not.toHaveBeenCalled();
    });

    it('valida antes de enviar y muestra cada error junto a su campo', async () => {
      const user = userEvent.setup();
      mockedGet.mockResolvedValue(null);

      renderWithProviders(<TaxDetailsView />, { permissions: MANAGER });

      await selectOption(user, /tipo de persona/i, 'Persona moral');
      await user.type(screen.getByLabelText(/^rfc/i), 'LOPA800101AB1');
      await user.type(screen.getByLabelText(/código postal fiscal/i), '066');
      await user.click(
        screen.getByRole('button', { name: 'Guardar datos fiscales' }),
      );

      expect(
        await screen.findByText(/persona moral tiene 12 caracteres/),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          'El código postal debe tener exactamente cinco dígitos',
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByText('La razón social o nombre legal es obligatorio'),
      ).toBeInTheDocument();
      expect(screen.getByLabelText(/^rfc/i)).toHaveAttribute(
        'aria-invalid',
        'true',
      );
      expect(mockedCreate).not.toHaveBeenCalled();
    });

    it('sólo ofrece regímenes y usos compatibles con lo elegido', async () => {
      const user = userEvent.setup();
      mockedGet.mockResolvedValue(null);

      renderWithProviders(<TaxDetailsView />, { permissions: MANAGER });

      await selectOption(user, /tipo de persona/i, 'Persona física');
      await selectOption(
        user,
        /régimen fiscal/i,
        '605 — Sueldos y Salarios e Ingresos Asimilados a Salarios',
      );

      screen.getByRole('combobox', { name: /uso de cfdi/i }).focus();
      await user.keyboard('{Enter}');
      expect(
        await screen.findByRole('option', { name: /^D01 — / }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('option', { name: 'G03 — Gastos en general' }),
      ).not.toBeInTheDocument();
    });

    it('con datos existentes los precarga y reemplaza con PUT', async () => {
      const user = userEvent.setup();
      mockedGet.mockResolvedValue(TAX_DETAILS);
      mockedUpdate.mockResolvedValue({
        ...TAX_DETAILS,
        legalName: 'ACME SERVICIOS SA DE CV',
      });

      renderWithProviders(<TaxDetailsView />, { permissions: MANAGER });

      const legalName = await screen.findByLabelText(
        /razón social \/ nombre legal/i,
      );
      expect(legalName).toHaveValue('ACME SA DE CV');
      const submit = screen.getByRole('button', { name: 'Guardar cambios' });
      expect(submit).toBeDisabled();

      await user.clear(legalName);
      await user.type(legalName, 'ACME SERVICIOS SA DE CV');
      await user.click(submit);

      await waitFor(() =>
        expect(toast.success).toHaveBeenCalledWith(TAX_DETAILS_UPDATED_MESSAGE),
      );
      expect(mockedUpdate).toHaveBeenCalledWith({
        personType: 'LEGAL_PERSON',
        legalName: 'ACME SERVICIOS SA DE CV',
        taxId: 'ACM800101AB1',
        invoiceUsageCode: 'G03',
        taxRegimeCode: '601',
        taxPostalCode: '06600',
      });
      expect(mockedCreate).not.toHaveBeenCalled();
    });

    it('muestra junto al campo el error de validación que devuelve el servidor', async () => {
      const user = userEvent.setup();
      mockedGet.mockResolvedValue(TAX_DETAILS);
      mockedUpdate.mockRejectedValue(
        httpError(400, [
          'No se aceptan RFC genéricos; captura el RFC del receptor de la factura.',
        ]),
      );

      renderWithProviders(<TaxDetailsView />, { permissions: MANAGER });

      const legalName = await screen.findByLabelText(
        /razón social \/ nombre legal/i,
      );
      await user.type(legalName, ' 2');
      await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

      expect(
        await screen.findByText(
          'No se aceptan RFC genéricos; captura el RFC del receptor de la factura.',
        ),
      ).toBeInTheDocument();
      expect(screen.getByLabelText(/^rfc/i)).toHaveAttribute(
        'aria-invalid',
        'true',
      );
      expect(toast.success).not.toHaveBeenCalled();
    });

    it('ante un 409 explica el conflicto y vuelve a cargar los datos', async () => {
      const user = userEvent.setup();
      mockedGet.mockResolvedValueOnce(null).mockResolvedValue(TAX_DETAILS);
      mockedCreate.mockRejectedValue(
        httpError(409, 'La cuenta ya tiene datos fiscales'),
      );

      renderWithProviders(<TaxDetailsView />, { permissions: MANAGER });

      await screen.findByRole('button', { name: 'Guardar datos fiscales' });
      await fillLegalPerson(user);
      await user.click(
        screen.getByRole('button', { name: 'Guardar datos fiscales' }),
      );

      expect(await screen.findByRole('alert')).toHaveTextContent(
        TAX_DETAILS_CONFLICT_MESSAGE,
      );
      await waitFor(() => expect(mockedGet).toHaveBeenCalledTimes(2));
      expect(
        await screen.findByRole('button', { name: 'Guardar cambios' }),
      ).toBeInTheDocument();
    });
  });
});

import { AxiosError, type AxiosResponse } from 'axios';

import apiClient from '@/lib/axios';
import {
  createTaxDetailsRequest,
  getTaxDetailsRequest,
  updateTaxDetailsRequest,
} from './_requests';
import type {
  TaxDetails,
  TaxDetailsPayload,
} from './_interfaces/tax-details.interface';

jest.mock('@/lib/axios', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn() },
}));

const mockedGet = apiClient.get as jest.Mock;
const mockedPost = apiClient.post as jest.Mock;
const mockedPut = apiClient.put as jest.Mock;

const PAYLOAD: TaxDetailsPayload = {
  personType: 'LEGAL_PERSON',
  legalName: 'ACME SA DE CV',
  taxId: 'ACM800101AB1',
  invoiceUsageCode: 'G03',
  taxRegimeCode: '601',
  taxPostalCode: '06600',
};

const TAX_DETAILS: TaxDetails = {
  ...PAYLOAD,
  id: 'tax-details-1',
  billingProfileId: 'billing-profile-1',
  createdAt: '2026-12-11T10:00:00.000Z',
  updatedAt: '2026-12-11T10:00:00.000Z',
};

/**
 * Arma un error de Axios con sólo el estado HTTP.
 *
 * @param status - Código HTTP.
 * @returns El error.
 * @throws Nunca lanza.
 * @example
 * httpError(404);
 */
function httpError(status: number): AxiosError {
  return new AxiosError(String(status), String(status), undefined, undefined, {
    status,
    data: {},
  } as AxiosResponse);
}

describe('_requests de datos fiscales', () => {
  beforeEach(() => jest.clearAllMocks());

  it('GET desenvuelve los datos de la respuesta', async () => {
    mockedGet.mockResolvedValue({
      data: { success: true, message: 'ok', data: TAX_DETAILS },
    });

    await expect(getTaxDetailsRequest()).resolves.toEqual(TAX_DETAILS);
    expect(mockedGet).toHaveBeenCalledWith('/api/v1/billing/tax-details');
  });

  it('GET convierte el 404 en «sin datos fiscales»', async () => {
    mockedGet.mockRejectedValue(httpError(404));

    await expect(getTaxDetailsRequest()).resolves.toBeNull();
  });

  it('GET deja pasar cualquier otro error', async () => {
    const error = httpError(500);
    mockedGet.mockRejectedValue(error);

    await expect(getTaxDetailsRequest()).rejects.toBe(error);
  });

  it('crea con POST y reemplaza con PUT, enviando todos los campos', async () => {
    mockedPost.mockResolvedValue({ data: { data: TAX_DETAILS } });
    mockedPut.mockResolvedValue({ data: { data: TAX_DETAILS } });

    await expect(createTaxDetailsRequest(PAYLOAD)).resolves.toEqual(
      TAX_DETAILS,
    );
    await expect(updateTaxDetailsRequest(PAYLOAD)).resolves.toEqual(
      TAX_DETAILS,
    );
    expect(mockedPost).toHaveBeenCalledWith(
      '/api/v1/billing/tax-details',
      PAYLOAD,
    );
    expect(mockedPut).toHaveBeenCalledWith(
      '/api/v1/billing/tax-details',
      PAYLOAD,
    );
  });
});

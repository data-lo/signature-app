import apiClient from '@/lib/axios';
import { getCreditOffersRequest } from './_requests';

jest.mock('@/lib/axios');

const mockedGet = apiClient.get as jest.Mock;

const OFFER = {
  catalogPriceId: 'precio-1',
  name: 'Documento adicional',
  quantity: 1,
  amount: 10000,
  currency: 'mxn',
  stripePriceId: 'price_ejemplo',
};

describe('getCreditOffersRequest', () => {
  beforeEach(() => mockedGet.mockReset());

  it('consulta GET /api/v1/payments/credit-offers y devuelve las dos llaves', async () => {
    mockedGet.mockResolvedValue({
      data: {
        success: true,
        message: '',
        data: { document: OFFER, biometric: null },
      },
    });

    await expect(getCreditOffersRequest()).resolves.toEqual({
      document: OFFER,
      biometric: null,
    });
    expect(mockedGet).toHaveBeenCalledWith('/api/v1/payments/credit-offers');
  });

  it('trata una llave ausente como null (sin oferta), no como error', async () => {
    mockedGet.mockResolvedValue({
      data: { success: true, message: '', data: { biometric: OFFER } },
    });

    await expect(getCreditOffersRequest()).resolves.toEqual({
      document: null,
      biometric: OFFER,
    });
  });

  it('propaga el error de la consulta', async () => {
    const error = { response: { status: 500 } };
    mockedGet.mockRejectedValue(error);

    await expect(getCreditOffersRequest()).rejects.toBe(error);
  });
});

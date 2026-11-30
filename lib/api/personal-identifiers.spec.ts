import apiClient from '@/lib/axios';

import { getOnboardingProfileRequest } from './auth';
import { acceptInvitationRequest } from './organization-invitations';
import { checkTaxIdRequest } from './users';

jest.mock('@/lib/axios', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn() },
}));

const mockedGet = apiClient.get as jest.Mock;
const mockedPost = apiClient.post as jest.Mock;

/**
 * Perfil cacheado de `GET /api/v1/users/me` con la información personal indicada.
 *
 * @param personalInformation - Campos de `personalInformation` a usar.
 * @returns La respuesta tal como la entrega axios.
 *
 * @example
 * cachedProfile({ taxId: 'PELJ850101ABC' });
 */
function cachedProfile(personalInformation: Record<string, unknown>) {
  return {
    data: {
      data: {
        id: 'user-1',
        firstName: 'Juan',
        lastName: 'Pérez',
        email: 'juan@empresa.com',
        roles: ['signer'],
        nationalId: 'PELJ850101HDFRNN08',
        signatureId: null,
        signingCredentialStatus: 'CONFIGURED',
        personalInformation: {
          phoneNumber: null,
          secondaryEmail: null,
          ...personalInformation,
        },
      },
    },
  };
}

describe('identificadores personales en la capa API', () => {
  beforeEach(() => {
    mockedGet.mockReset();
    mockedPost.mockReset();
  });

  it('checkTaxIdRequest consulta check-tax-id con el parámetro taxId', async () => {
    mockedGet.mockResolvedValue({ data: { data: { exists: true } } });

    await expect(checkTaxIdRequest('XAXX010101000')).resolves.toBe(true);
    expect(mockedGet).toHaveBeenCalledWith('/api/v1/users/check-tax-id', {
      params: { taxId: 'XAXX010101000' },
    });
  });

  it('acceptInvitationRequest manda taxId en el cuerpo', async () => {
    mockedPost.mockResolvedValue({ data: {} });

    await acceptInvitationRequest('token-1', 'XAXX010101000');

    expect(mockedPost).toHaveBeenCalledWith(
      '/api/v1/organizations/invitations/token-1/accept',
      { taxId: 'XAXX010101000' },
    );
  });

  it('getOnboardingProfileRequest lee taxId del perfil', async () => {
    mockedGet.mockResolvedValue(
      cachedProfile({ taxId: 'PELJ850101ABC', rfc: 'PELJ850101ABC' }),
    );

    const user = await getOnboardingProfileRequest();

    expect(user.taxId).toBe('PELJ850101ABC');
    expect(user).not.toHaveProperty('rfc');
  });

  /** Transición: un backend anterior al renombre sólo manda `rfc`. */
  it('getOnboardingProfileRequest cae al obsoleto rfc si no viene taxId', async () => {
    mockedGet.mockResolvedValue(cachedProfile({ rfc: 'PELJ850101ABC' }));

    expect((await getOnboardingProfileRequest()).taxId).toBe('PELJ850101ABC');
  });

  it('getOnboardingProfileRequest deja taxId en null si no hay ninguno', async () => {
    mockedGet.mockResolvedValue(cachedProfile({}));

    expect((await getOnboardingProfileRequest()).taxId).toBeNull();
  });
});

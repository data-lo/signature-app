import apiClient from '@/lib/axios';

import { registerRequest, type RegisterRequestValues } from './_requests';

jest.mock('@/lib/axios', () => ({
  __esModule: true,
  default: { post: jest.fn() },
}));

const mockedPost = apiClient.post as jest.Mock;

const values: RegisterRequestValues = {
  firstName: 'Ana',
  lastName: 'Gómez',
  email: 'ana@empresa.com',
  nationalId: 'GOMA900101MDFRNN01',
  taxId: 'GOMA900101ABC',
  password: 'Password123!',
  confirmPassword: 'Password123!',
  turnstileToken: '0.token-del-widget',
  acceptedTerms: true,
};

describe('registerRequest', () => {
  beforeEach(() => {
    mockedPost.mockReset();
    mockedPost.mockResolvedValue({ data: { data: { userId: 'user-1' } } });
  });

  /**
   * El registro sólo crea la cuenta: el token de la invitación se queda en el cliente, que la
   * acepta después con su propio endpoint. Mandarlo al registro daría a entender que ahí se usa.
   */
  it('no manda el token de la invitación al registro', async () => {
    await registerRequest({ ...values, invitationToken: 'invite-token-1' });

    const [, body] = mockedPost.mock.calls[0];
    expect(body).not.toHaveProperty('invitationToken');
    expect(body).toMatchObject({ taxId: 'GOMA900101ABC', turnstileToken: '0.token-del-widget' });
  });

  it('manda la confirmación de términos y nunca la fecha ni la versión', async () => {
    await registerRequest(values);

    const [, body] = mockedPost.mock.calls[0];
    expect(body).toMatchObject({ acceptedTerms: true });
    expect(body).not.toHaveProperty('termsAcceptedAt');
    expect(body).not.toHaveProperty('termsVersion');
  });
});

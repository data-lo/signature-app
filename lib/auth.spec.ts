import apiClient from './axios';
import { clearAuthToken } from './cookies';
import { logout } from './auth';

jest.mock('./axios', () => ({
  __esModule: true,
  default: { post: jest.fn() },
}));
jest.mock('./cookies', () => ({ clearAuthToken: jest.fn() }));

const mockedPost = apiClient.post as jest.Mock;
const mockedClear = clearAuthToken as jest.Mock;

describe('logout', () => {
  beforeEach(() => jest.clearAllMocks());

  it('invalida la sesión en el backend y borra la cookie', async () => {
    mockedPost.mockResolvedValue({ data: { success: true } });

    await logout();

    expect(mockedPost).toHaveBeenCalledWith('/api/v1/auth/logout');
    expect(mockedClear).toHaveBeenCalledTimes(1);
  });

  /** La sesión del cliente se cierra aunque el backend no responda: no espera las cuatro horas. */
  it('borra la cookie aunque falle la llamada al backend', async () => {
    mockedPost.mockRejectedValue(new Error('sin red'));

    await expect(logout()).rejects.toThrow('sin red');
    expect(mockedClear).toHaveBeenCalledTimes(1);
  });
});

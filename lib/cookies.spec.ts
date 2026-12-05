import Cookies from 'js-cookie';
import {
  SESSION_TTL_MS,
  TOKEN_COOKIE_NAME,
  clearAuthToken,
  getAuthToken,
  setAuthToken,
} from './cookies';

jest.mock('js-cookie', () => ({
  __esModule: true,
  default: { set: jest.fn(), get: jest.fn(), remove: jest.fn() },
}));

const mockedCookies = Cookies as unknown as {
  set: jest.Mock;
  get: jest.Mock;
  remove: jest.Mock;
};

const LOGIN_AT = new Date('2026-12-04T12:00:00.000Z');

/** Arma un JWT sin firma válida: la cookie sólo lee el payload. */
function jwtWith(payload: Record<string, unknown>): string {
  const encode = (value: object) =>
    btoa(JSON.stringify(value))
      .replace(/=+$/, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.firma`;
}

describe('cookie de sesión', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers().setSystemTime(LOGIN_AT);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('la vigencia de respaldo es de cuatro horas, la misma del backend', () => {
    expect(SESSION_TTL_MS).toBe(4 * 60 * 60 * 1000);
  });

  it('vence exactamente con el exp del token: cuatro horas después del login', () => {
    const iat = LOGIN_AT.getTime() / 1000;
    const token = jwtWith({ sub: 'user-1', iat, exp: iat + 4 * 60 * 60 });

    setAuthToken(token);

    const [name, value, options] = mockedCookies.set.mock.calls[0];
    expect(name).toBe(TOKEN_COOKIE_NAME);
    expect(value).toBe(token);
    expect(options.expires).toEqual(
      new Date(LOGIN_AT.getTime() + 4 * 60 * 60 * 1000),
    );
  });

  it('sin exp en el token, vence a las cuatro horas y no a un día', () => {
    setAuthToken(jwtWith({ sub: 'user-1' }));

    expect(mockedCookies.set.mock.calls[0][2].expires).toEqual(
      new Date(LOGIN_AT.getTime() + SESSION_TTL_MS),
    );
  });

  it('con un token ilegible también usa las cuatro horas', () => {
    setAuthToken('no-es-un-jwt');

    expect(mockedCookies.set.mock.calls[0][2].expires).toEqual(
      new Date(LOGIN_AT.getTime() + SESSION_TTL_MS),
    );
  });

  it('se borra al cerrar sesión, sin esperar a que venza', () => {
    clearAuthToken();

    expect(mockedCookies.remove).toHaveBeenCalledWith(TOKEN_COOKIE_NAME);
  });

  it('se lee por su nombre', () => {
    mockedCookies.get.mockReturnValue('jwt');

    expect(getAuthToken()).toBe('jwt');
    expect(mockedCookies.get).toHaveBeenCalledWith(TOKEN_COOKIE_NAME);
  });
});

import { translate } from '@/lib/i18n/global-translator';
import { AxiosError, type AxiosResponse } from 'axios';

import {
  resolveTaxDetailsSaveError,
  TAX_DETAILS_CONFLICT_MESSAGE as TAX_DETAILS_CONFLICT_MESSAGE_KEY,
  TAX_DETAILS_FORBIDDEN_MESSAGE as TAX_DETAILS_FORBIDDEN_MESSAGE_KEY,
  TAX_DETAILS_GONE_MESSAGE as TAX_DETAILS_GONE_MESSAGE_KEY,
  TAX_DETAILS_SAVE_ERROR_MESSAGE as TAX_DETAILS_SAVE_ERROR_MESSAGE_KEY,
} from './tax-details-error';

const TAX_DETAILS_CONFLICT_MESSAGE = translate(TAX_DETAILS_CONFLICT_MESSAGE_KEY);
const TAX_DETAILS_FORBIDDEN_MESSAGE = translate(TAX_DETAILS_FORBIDDEN_MESSAGE_KEY);
const TAX_DETAILS_GONE_MESSAGE = translate(TAX_DETAILS_GONE_MESSAGE_KEY);
const TAX_DETAILS_SAVE_ERROR_MESSAGE = translate(TAX_DETAILS_SAVE_ERROR_MESSAGE_KEY);

/**
 * Arma un error de Axios con el estado y el cuerpo que respondería signature-server.
 *
 * @param status - Código HTTP.
 * @param message - Campo `message` del cuerpo: texto (error de dominio) o lista (class-validator).
 * @returns El error listo para pasarlo al mapeo.
 * @throws Nunca lanza.
 * @example
 * httpError(409, 'Ya existen datos fiscales');
 */
function httpError(status: number, message?: string | string[]): AxiosError {
  return new AxiosError(String(status), String(status), undefined, undefined, {
    status,
    data: { statusCode: status, message },
  } as AxiosResponse);
}

describe('resolveTaxDetailsSaveError', () => {
  // Textos copiados de los validadores de signature-server (feat/signature-370/371).
  it('reparte los mensajes de class-validator entre los campos a los que se refieren', () => {
    const resolved = resolveTaxDetailsSaveError(
      httpError(400, [
        'El nombre o razón social es obligatorio',
        'El RFC de una persona moral debe tener 12 caracteres: 3 letras, la fecha AAMMDD y la homoclave.',
        'El código postal fiscal debe tener cinco dígitos.',
        'El régimen fiscal es obligatorio',
        'El tipo de persona debe ser NATURAL_PERSON o LEGAL_PERSON',
      ]),
    );

    expect(resolved.status).toBe(400);
    expect(resolved.fieldErrors).toEqual({
      legalName: 'El nombre o razón social es obligatorio',
      taxId:
        'El RFC de una persona moral debe tener 12 caracteres: 3 letras, la fecha AAMMDD y la homoclave.',
      taxPostalCode: 'El código postal fiscal debe tener cinco dígitos.',
      taxRegimeCode: 'El régimen fiscal es obligatorio',
      personType: 'El tipo de persona debe ser NATURAL_PERSON o LEGAL_PERSON',
    });
    expect(resolved.message).toMatch(/Revisa los campos marcados/);
  });

  it('un error de compatibilidad se marca en el uso de CFDI aunque mencione otros datos', () => {
    const resolved = resolveTaxDetailsSaveError(
      httpError(400, 'El uso de CFDI D01 no aplica a personas morales.'),
    );

    expect(resolved.fieldErrors).toEqual({
      invoiceUsageCode: 'El uso de CFDI D01 no aplica a personas morales.',
    });
  });

  it('un 400 sin campo reconocible se muestra como mensaje general', () => {
    const resolved = resolveTaxDetailsSaveError(
      httpError(400, 'Cuerpo de la solicitud inválido'),
    );

    expect(resolved.fieldErrors).toEqual({});
    expect(resolved.message).toBe('Cuerpo de la solicitud inválido');
  });

  it.each([
    [409, TAX_DETAILS_CONFLICT_MESSAGE],
    [404, TAX_DETAILS_GONE_MESSAGE],
    [403, TAX_DETAILS_FORBIDDEN_MESSAGE],
    [500, TAX_DETAILS_SAVE_ERROR_MESSAGE],
  ])('traduce el estado %i a un mensaje comprensible', (status, message) => {
    expect(
      resolveTaxDetailsSaveError(httpError(status, 'detalle interno')),
    ).toEqual({ status, fieldErrors: {}, message });
  });

  it('un fallo de red sin respuesta usa el mensaje genérico', () => {
    expect(resolveTaxDetailsSaveError(new Error('Network Error'))).toEqual({
      status: null,
      fieldErrors: {},
      message: TAX_DETAILS_SAVE_ERROR_MESSAGE,
    });
  });
});

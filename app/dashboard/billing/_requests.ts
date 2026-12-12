import { isAxiosError } from 'axios';

import apiClient from '@/lib/axios';
import type {
  TaxDetails,
  TaxDetailsPayload,
} from './_interfaces/tax-details.interface';

/** Ruta de los datos fiscales de la cuenta activa. */
const TAX_DETAILS_ENDPOINT = '/api/v1/billing/tax-details';

/** Sobre `BaseResponse` del backend. */
interface TaxDetailsResponse {
  success: boolean;
  message: string;
  data: TaxDetails;
}

/**
 * Los datos fiscales de la cuenta activa: `GET /api/v1/billing/tax-details`.
 *
 * Sin parámetros: de qué cuenta son lo decide el backend con el `X-Account-Id` que manda el
 * interceptor. Un 404 significa que aún no se han capturado, y se devuelve como `null` para que la
 * pantalla lo trate como un estado normal y no como un error.
 *
 * @returns Los datos fiscales, o `null` si la cuenta no los tiene.
 *
 * @throws {AxiosError} Si la consulta falla por otro motivo (403, 500…).
 *
 * @example
 * ```ts
 * const taxDetails = await getTaxDetailsRequest(); // null si no hay
 * ```
 */
export async function getTaxDetailsRequest(): Promise<TaxDetails | null> {
  try {
    const { data } =
      await apiClient.get<TaxDetailsResponse>(TAX_DETAILS_ENDPOINT);
    return data.data;
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) {
      return null;
    }
    throw error;
  }
}

/**
 * Crea los datos fiscales de la cuenta activa: `POST /api/v1/billing/tax-details`.
 *
 * @param payload - Los seis campos, ya normalizados.
 * @returns Los datos fiscales creados.
 *
 * @throws {AxiosError} 400 si el backend rechaza algún dato; 409 si ya existían.
 *
 * @example
 * ```ts
 * await createTaxDetailsRequest(payload);
 * ```
 */
export async function createTaxDetailsRequest(
  payload: TaxDetailsPayload,
): Promise<TaxDetails> {
  const { data } = await apiClient.post<TaxDetailsResponse>(
    TAX_DETAILS_ENDPOINT,
    payload,
  );
  return data.data;
}

/**
 * Reemplaza los datos fiscales de la cuenta activa con los seis campos:
 * `PUT /api/v1/billing/tax-details`.
 *
 * @param payload - Los seis campos, ya normalizados.
 * @returns Los datos fiscales tal como quedaron.
 *
 * @throws {AxiosError} 400 si el backend rechaza algún dato; 404 si ya no existen.
 *
 * @example
 * ```ts
 * await updateTaxDetailsRequest(payload);
 * ```
 */
export async function updateTaxDetailsRequest(
  payload: TaxDetailsPayload,
): Promise<TaxDetails> {
  const { data } = await apiClient.put<TaxDetailsResponse>(
    TAX_DETAILS_ENDPOINT,
    payload,
  );
  return data.data;
}

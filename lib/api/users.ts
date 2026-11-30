import apiClient from '@/lib/axios';

/**
 * Público (sin JWT) — usado desde /join y /signup para bifurcar el flujo de invitación a
 * organización: dice si un identificador fiscal (en México, el RFC) ya tiene cuenta.
 *
 * @param taxId - Identificador fiscal capturado.
 * @returns `true` si ya pertenece a un usuario registrado.
 *
 * @example
 * const exists = await checkTaxIdRequest('XAXX010101000');
 */
export async function checkTaxIdRequest(taxId: string): Promise<boolean> {
  const { data } = await apiClient.get<{
    success: boolean;
    message: string;
    data: { exists: boolean };
  }>('/api/v1/users/check-tax-id', { params: { taxId } });

  return data.data.exists;
}

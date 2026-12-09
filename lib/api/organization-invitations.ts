import apiClient from '@/lib/axios';

export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'EXPIRED';

export interface InvitationPreview {
  organizationId: string;
  organizationName: string;
  email: string;
  status: InvitationStatus;
}

export async function getInvitationPreviewRequest(
  token: string,
): Promise<InvitationPreview> {
  const { data } = await apiClient.get<{
    success: boolean;
    message: string;
    data: InvitationPreview;
  }>(`/api/v1/organizations/invitations/${token}`);

  return data.data;
}

/**
 * Acepta una invitación identificándose con el identificador fiscal (en México, el RFC).
 *
 * @param token - Token de la invitación.
 * @param taxId - Identificador fiscal de quien se une.
 * @returns Nada; la membresía queda creada.
 *
 * @example
 * await acceptInvitationRequest(token, 'XAXX010101000');
 */
export async function acceptInvitationRequest(
  token: string,
  taxId: string,
): Promise<void> {
  await apiClient.post(`/api/v1/organizations/invitations/${token}/accept`, {
    taxId,
  });
}

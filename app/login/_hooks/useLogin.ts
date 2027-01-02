'use client';

import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import type { AxiosError } from 'axios';
import apiClient from '@/lib/axios';
import { setAuthToken } from '@/lib/cookies';
import { clearDocumentsViewPreferences } from '@/lib/documents-view-preference';
import {
  getPendingSignatureContext,
  clearPendingSignatureContext,
} from '@/lib/pending-signature-context';
import { getPendingSignatureCaptureToken } from '@/lib/pending-signature-capture';
import { resolvePublicSigningDestination } from '@/lib/public-signing-context';
import { resolvePostLoginDestination } from '@/lib/auth-redirect';
import { setPendingRegistrationContext } from '@/lib/pending-registration-context';
import { resendOtpRequest } from '@/app/signup/_requests';
import { loginRequest } from '../_requests';
import type { LoginFormValues } from '../_schemas';
import { logSafeError } from '@/lib/observability/safe-log';
import { getPendingOrganizationInvitation, invitationPath } from '@/lib/pending-organization-invitation';

export function useLogin() {
  const router = useRouter();

  return useMutation({
    mutationFn: (values: LoginFormValues) => loginRequest(values),
    onSuccess: async (data) => {
      setAuthToken(data.token);
      // Cada sesión abre Documentos en "Todos": se descarta la pestaña que haya quedado de una
      // sesión que terminó sin cerrar (token vencido, navegador cerrado).
      clearDocumentsViewPreferences();

      const organizationInvitation = getPendingOrganizationInvitation();
      if (organizationInvitation) {
        window.location.href = invitationPath(organizationInvitation);
        return;
      }

      // Ver historia "Notificación por Email para Firma Simple y Vinculación de Cuenta": si el
      // usuario llegó desde /access-document y tuvo que iniciar sesión (Casos B/C — Registro
      // redirige a /login antes de vincular), se vincula su accountId al Collaborator pendiente
      // y se le manda directo al documento en vez del dashboard de documentos. Best-effort:
      // si la vinculación falla, igual se le manda al documento — sign() reintenta la
      // vinculación por email al firmar (Caso A), así que el usuario nunca queda atascado.
      /**
       * Regreso a la captura de firma: el usuario escaneó el QR en su celular, no tenía sesión y
       * `/signature-capture` guardó el token antes de mandarlo aquí. Se le devuelve a la captura
       * en vez de al dashboard, que es donde acabaría sin esto — con el QR ya gastado y sin forma
       * de retomarlo. Va antes que la vinculación de documento porque son flujos excluyentes y
       * este es el que el usuario tiene delante en ese momento.
       */
      if (getPendingSignatureCaptureToken()) {
        window.location.href = '/signature-capture';
        return;
      }

      /**
       * Invitación de la pantalla pública de firma: se vincula ESA invitación y sólo se abre el
       * dashboard si el backend lo confirma; si la cuenta no corresponde, se vuelve a la pantalla
       * pública, que lo explica. Va antes del contexto anterior (localStorage), que queda para los
       * enlaces de testigos y revisores.
       */
      const publicSigningDestination = await resolvePublicSigningDestination();
      if (publicSigningDestination) {
        window.location.href = publicSigningDestination;
        return;
      }

      const pendingContext = getPendingSignatureContext();
      if (pendingContext) {
        try {
          await apiClient.patch(
            `/api/v1/document/${pendingContext.documentId}/link-collaborator`,
          );
        } catch (error) {
          logSafeError('[login] no se pudo vincular la cuenta al documento pendiente', error);
        }
        clearPendingSignatureContext();
        window.location.href = `/dashboard/documents/${pendingContext.documentId}`;
        return;
      }

      // Sin un flujo pendiente: la ruta protegida que pidió antes de iniciar sesión
      // (`?returnTo=`, validada como ruta interna) o el dashboard de documentos.
      window.location.href = resolvePostLoginDestination(window.location.search);
    },
    onError: async (error, variables) => {
      logSafeError('[login] falló el inicio de sesión', error);

      // Una pre-cuenta (isEmailVerified:false) responde 403 en vez de 401 (ver
      // AuthService.login) — en vez de un error genérico, se le reenvía un OTP y se le manda a
      // /signup/verify, igual que si acabara de registrarse (ver historia "Auth: Flujo de
      // Pre-registro, Verificación OTP y Control por CURP").
      if ((error as AxiosError).response?.status === 403) {
        try {
          const result = await resendOtpRequest(variables.email);
          setPendingRegistrationContext({
            email: result.email,
            maskedEmail: result.maskedEmail,
            isNewPreRegistration: false,
          });
          router.push('/signup/verify');
          return;
        } catch (resendError) {
          logSafeError('[login] no se pudo reenviar el OTP tras el 403 de correo no verificado', resendError);
        }
      }

    },
  });
}

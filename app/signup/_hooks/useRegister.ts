'use client';

import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { setPendingRegistrationContext } from '@/lib/pending-registration-context';
import { registerRequest, type RegisterRequestValues } from '../_requests';
import { logSafeError } from '@/lib/observability/safe-log';

interface UseRegisterOptions {
  /**
   * Se invoca cuando el registro falla. Existe para que el formulario reinicie el CAPTCHA: el
   * token de Turnstile es de un solo uso, así que reintentar con el mismo lo rechazaría siempre
   * y el usuario quedaría atorado viendo el mismo error.
   */
  onError?: () => void;
}

/**
 * Crea la cuenta y continúa a verificar el correo. Las invitaciones se confirman después de
 * completar la autenticación.
 *
 * @param options.onError - Se llama si el REGISTRO falla (no la invitación), para reiniciar el
 *   CAPTCHA.
 * @returns La mutación de registro.
 *
 * @example
 * ```ts
 * const registerMutation = useRegister({ onError: resetTurnstile });
 * registerMutation.mutate({ ...values, invitationToken, turnstileToken });
 * ```
 */
export function useRegister({ onError }: UseRegisterOptions = {}) {
  const router = useRouter();
  return useMutation({
    mutationFn: (values: RegisterRequestValues) => registerRequest(values),
    onSuccess: async (data) => {

      // El registro ya no deja la cuenta lista para usarse (ver historia "Auth: Flujo de
      // Pre-registro, Verificación OTP y Control por CURP") — siempre manda a verificar el OTP,
      // sea una pre-cuenta nueva o un CURP con un registro pendiente al que se le reenvió el
      // código (isNewPreRegistration:false).
      setPendingRegistrationContext({
        email: data.email,
        maskedEmail: data.maskedEmail,
        isNewPreRegistration: data.isNewPreRegistration,
      });
      router.push('/signup/verify');
    },
    onError: (error) => {
      logSafeError('[register] falló la creación de cuenta', error);
      onError?.();
    },
  });
}


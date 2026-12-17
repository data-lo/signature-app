import type { BillingAccess } from '@/lib/api/billing';

/**
 * Indica si conviene mostrar el saldo de firmas biométricas de la cuenta activa.
 *
 * Se muestra si el plan incluye la firma biométrica (aunque el saldo sea `0`, que es una respuesta
 * útil), o si la cuenta tiene saldo aunque su plan ya no la incluya: los créditos comprados siguen
 * siendo suyos. Sin la capacidad y sin saldo, el renglón no le dice nada útil.
 *
 * @param billing - Estado de facturación de la cuenta activa.
 * @returns `true` si hay que dibujar el saldo biométrico.
 *
 * @example
 * ```ts
 * shouldShowBiometricCredits(buildBillingAccess({ credits: creditsOf(0, 4) })); // true
 * ```
 */
export function shouldShowBiometricCredits(
  billing: Pick<BillingAccess, 'credits' | 'actions'>,
): boolean {
  return (
    billing.actions.graphSignatureBiometrics ||
    billing.credits.biometric.available > 0
  );
}


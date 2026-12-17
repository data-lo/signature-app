import type { MessageKey } from '@/lib/i18n/global-translator';
import type { GeolocationErrorReason } from './useGeolocation';

export const GEOLOCATION_PERMISSION_INSTRUCTION: MessageKey =
  'common.geolocation.permissionInstruction';

/**
 * Por qué no se pudo obtener la ubicación, en palabras del firmante. La comparten todas las
 * pantallas de firma —con cuenta y de invitado— porque sin ubicación ninguna firma se registra.
 */
export const GEOLOCATION_ERROR_MESSAGES = {
  unsupported: 'common.geolocation.reasons.unsupported',
  'permission-denied': 'common.geolocation.reasons.permission-denied',
  'position-unavailable': 'common.geolocation.reasons.position-unavailable',
  timeout: 'common.geolocation.reasons.timeout',
} as const satisfies Record<GeolocationErrorReason, MessageKey>;

/** Motivo genérico cuando el navegador no dice por qué falló la ubicación. */
export const GEOLOCATION_UNKNOWN_REASON: MessageKey =
  'common.geolocation.reasons.position-unavailable';

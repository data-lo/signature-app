import { translate, type MessageKey, type Translate } from '@/lib/i18n/global-translator';
import { isAxiosError } from 'axios';

/**
 * Por qué falló el flujo de pagos, en las categorías que **cambian lo que el usuario puede
 * hacer**. No son las categorías de HTTP: son "reintenta", "vuelve a entrar" y "esto no lo
 * arreglas tú".
 *
 * La distinción existe por un fallo real: la sección de pagos dejó de cargar en el entorno
 * desplegado y la pantalla decía lo mismo que diría si Stripe estuviera caído, si la ruta no
 * existiera en ese backend o si la sesión hubiera expirado. El reporte llegó sin causa porque la
 * interfaz no daba ninguna, y el detalle sólo existía en la consola del navegador — donde nadie
 * mira antes de reportar.
 */
export type PaymentsErrorKind =
  | 'unauthorized'
  | 'not-found'
  | 'misconfigured'
  | 'unavailable'
  | 'network'
  | 'unknown';

export class PaymentsError extends Error {
  readonly kind: PaymentsErrorKind;
  /** Código HTTP, cuando lo hubo. Es lo primero que sirve en un reporte de soporte. */
  readonly status: number | null;

  constructor(kind: PaymentsErrorKind, status: number | null, message: string) {
    super(message);
    this.name = 'PaymentsError';
    this.kind = kind;
    this.status = status;
  }
}

/**
 * Clasifica el fallo por su código de respuesta.
 *
 * Cada rama corresponde a algo que de verdad pasó o puede pasar en este flujo:
 *
 * - **404** — el backend de ese entorno no expone `/api/v1/payments`. Ocurre al apuntar el
 *   frontend a una rama donde el módulo de pagos no existe, y es indistinguible de "está caído"
 *   si no se mira el código.
 * - **500** — el backend levanta pero su integración con Stripe está mal configurada (llave de
 *   otra cuenta, revocada, o restringida sin permiso de lectura). Reintentar no sirve de nada.
 * - **502/503/504** — el proveedor no respondió. Es el único caso donde esperar y reintentar es
 *   la respuesta correcta.
 * - **sin respuesta** — no se llegó al servidor (red caída, backend apagado, rewrite mal
 *   apuntado).
 */
export function toPaymentsError(error: unknown): PaymentsError {
  if (!isAxiosError(error)) {
    return new PaymentsError(
      'unknown',
      null,
      error instanceof Error ? error.message : 'Error desconocido',
    );
  }

  const status = error.response?.status ?? null;
  const message = error.message;

  if (status === null) {
    return new PaymentsError('network', null, message);
  }

  if (status === 401 || status === 403) {
    return new PaymentsError('unauthorized', status, message);
  }

  if (status === 404) {
    return new PaymentsError('not-found', status, message);
  }

  if (status >= 500 && status < 502) {
    return new PaymentsError('misconfigured', status, message);
  }

  if (status >= 502) {
    return new PaymentsError('unavailable', status, message);
  }

  return new PaymentsError('unknown', status, message);
}

interface PaymentsErrorPresentation {
  title: string;
  description: string;
  /** Si no, se oculta el botón: ofrecer "Reintentar" donde no puede funcionar es una burla. */
  canRetry: boolean;
}

const PRESENTATION: Record<
  PaymentsErrorKind,
  { title: MessageKey; description: MessageKey; canRetry: boolean }
> = {
  unauthorized: {
    title: 'plans.errors.unauthorized.title',
    description: 'plans.errors.unauthorized.description',
    canRetry: false,
  },
  'not-found': {
    title: 'plans.errors.notFound.title',
    description: 'plans.errors.notFound.description',
    canRetry: false,
  },
  misconfigured: {
    title: 'plans.errors.misconfigured.title',
    description: 'plans.errors.misconfigured.description',
    canRetry: false,
  },
  unavailable: {
    title: 'plans.errors.unavailable.title',
    description: 'plans.errors.unavailable.description',
    canRetry: true,
  },
  network: {
    title: 'plans.errors.network.title',
    description: 'plans.errors.network.description',
    canRetry: true,
  },
  unknown: {
    title: 'plans.errors.unknown.title',
    description: 'plans.errors.unknown.description',
    canRetry: true,
  },
};

/**
 * Qué mostrar en la pantalla de error.
 *
 * Acepta un `Error` cualquiera —es lo que recibe un error boundary— y cae al mensaje genérico si
 * no es uno nuestro: un fallo de render inesperado no debe acabar diciéndole al usuario que el
 * proveedor de pagos está caído.
 *
 * @param error - Error que llegó al boundary.
 * @param t - Traductor; por omisión, el global.
 * @returns Título y descripción traducidos, si conviene ofrecer reintento y el estado HTTP.
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * describePaymentsError(new Error('boom')).title; // 'No pudimos cargar los planes'
 * ```
 */
export function describePaymentsError(
  error: unknown,
  t: Translate = translate,
): PaymentsErrorPresentation & {
  status: number | null;
} {
  const kind =
    error instanceof PaymentsError ? error.kind : ('unknown' as const);
  const status = error instanceof PaymentsError ? error.status : null;

  const { title, description, canRetry } = PRESENTATION[kind];
  return { title: t(title), description: t(description), canRetry, status };
}

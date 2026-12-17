/** Número en formato internacional E.164 sin `+`: sólo dígitos, de 8 a 15. */
const INTERNATIONAL_PHONE_PATTERN = /^\d{8,15}$/;

/**
 * Arma el enlace para abrir un chat de WhatsApp con un número y un mensaje precargado.
 *
 * El mensaje se codifica con `encodeURIComponent` (espacios como `%20`, no como `+`, que es como
 * lo espera `wa.me`). La URL base funciona con o sin barra final.
 *
 * @param baseUrl - URL base de WhatsApp, por ejemplo `https://wa.me/`.
 * @param phoneNumber - Número de destino en formato internacional, sólo dígitos.
 * @param message - Texto precargado en el chat; si está vacío, el enlace va sin `text`.
 * @returns El enlace completo, o `null` si el número no tiene el formato esperado.
 * @throws Nunca lanza: un número inválido devuelve `null` para que quien llama decida no pintar el enlace.
 *
 * @example
 * ```ts
 * buildWhatsAppUrl('https://wa.me/', '526141034836', 'Hola, necesito ayuda');
 * // 'https://wa.me/526141034836?text=Hola%2C%20necesito%20ayuda'
 * ```
 */
export function buildWhatsAppUrl(
  baseUrl: string,
  phoneNumber: string,
  message: string,
): string | null {
  if (!INTERNATIONAL_PHONE_PATTERN.test(phoneNumber)) return null;

  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const text = message.trim();

  return text
    ? `${base}${phoneNumber}?text=${encodeURIComponent(text)}`
    : `${base}${phoneNumber}`;
}

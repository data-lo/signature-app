/** Formato de los avisos en español, también para mensajes devueltos por el servidor. */
export function formatToastMessage(message: string, locale: string): string {
  if (locale !== 'es') return message;

  const text = message.trim()
    .replace(/^No se pudo\b/i, 'No se ha podido')
    .replace(/^No pudimos\b/i, 'No hemos podido')
    .replace(/^Ocurrió un error\b/i, 'Ha ocurrido un error')
    .replace(/^¡/, '')
    .replace(/[.!¡\s]+$/, '');

  return text ? `¡${text}!` : message;
}

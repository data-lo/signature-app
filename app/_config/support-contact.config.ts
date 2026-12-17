/**
 * Datos del contacto de soporte por WhatsApp que se muestran en toda la aplicación.
 *
 * Es el único lugar donde viven el número, el mensaje y los textos del botón flotante: el
 * componente `WhatsAppContactButton` los recibe por propiedades y no tiene ninguno fijo. Para
 * cambiar el destinatario o el mensaje basta con editar este archivo.
 *
 * - `phoneNumber`: formato internacional, sólo dígitos (sin `+`, espacios ni guiones).
 * - `message`: texto precargado en el chat; el componente lo codifica para la URL.
 * - `baseUrl`: URL base de WhatsApp a la que se le agregan el número y el mensaje.
 * - `label`: texto visible del botón.
 * - `ariaLabel`: nombre accesible del botón; contiene el texto visible (WCAG 2.5.3).
 *
 * El número es el que usa hoy el sitio público; falta confirmar que también sea el de soporte
 * de la aplicación.
 */
export const SUPPORT_WHATSAPP_CONTACT = {
  phoneNumber: '526141034836',
  message: 'Hola, necesito ayuda en firmalo',
  baseUrl: 'https://wa.me/',
  label: '¿Necesitas ayuda? Contáctanos',
  ariaLabel: '¿Necesitas ayuda? Contáctanos por WhatsApp',
} as const;

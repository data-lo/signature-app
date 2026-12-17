import type { SVGProps } from 'react';

import { buildWhatsAppUrl } from '@/lib/whatsapp-url';
import { cn } from '@/lib/utils';

/**
 * Espacio que hay que reservar al final del documento para que el botón no tape el último
 * control de la página en pantallas chicas: ahí, al llegar al final del scroll, ya no hay forma
 * de mover el contenido por encima del botón. Son los 48 px del botón, los 16 px que lo separan
 * del borde y 16 px de aire, más el área segura de iOS. Desde `sm` no hace falta: el contenido
 * deja libre la esquina y el scroll ya lo despeja.
 *
 * Se aplica al `<body>` en el layout raíz; si cambia el tamaño o la posición del botón, hay que
 * ajustarlo aquí mismo.
 */
export const WHATSAPP_CONTACT_CLEARANCE_CLASS =
  'max-sm:pb-[calc(5rem+env(safe-area-inset-bottom))]';

/**
 * Espacio extra, desde `sm`, para las áreas de contenido que ponen controles en la esquina
 * inferior derecha al final de la página (la paginación de las tablas del dashboard). Son los
 * 48 px del botón, los 24 px que lo separan del borde y 24 px de aire. En móvil ya lo cubre
 * `WHATSAPP_CONTACT_CLEARANCE_CLASS`.
 *
 * Va en el contenedor que crece con la página (en el dashboard, `SidebarInset`), no en el
 * `<body>`: así el relleno queda dentro de su altura mínima y las páginas cortas no ganan
 * scroll.
 */
export const WHATSAPP_CONTACT_CONTENT_CLEARANCE_CLASS = 'sm:pb-24';

export interface WhatsAppContactButtonProps {
  /** Número de destino en formato internacional, sólo dígitos (sin `+`, espacios ni guiones). */
  phoneNumber: string;
  /** Mensaje precargado en el chat, sin codificar. */
  message: string;
  /** URL base de WhatsApp, por ejemplo `https://wa.me/`. */
  baseUrl: string;
  /** Texto visible del botón. En pantallas chicas queda sólo para lectores de pantalla. */
  label: string;
  /** Nombre accesible del botón; debe contener el texto visible. */
  ariaLabel: string;
  /** Clases extra para ajustar la posición en una pantalla concreta. */
  className?: string;
}

/**
 * Logotipo de WhatsApp (trazo de Simple Icons, licencia CC0). Es decorativo: el nombre
 * accesible lo da el enlace.
 *
 * @param props - Propiedades del `<svg>` (tamaño, clases).
 * @returns El ícono en SVG, con `currentColor` como relleno.
 * @throws Nunca lanza.
 * @example
 * ```tsx
 * <WhatsAppIcon className="size-6" />
 * ```
 */
function WhatsAppIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  );
}

/**
 * Botón flotante para escribir a soporte por WhatsApp, fijo en la esquina inferior derecha.
 *
 * No tiene datos propios: número, mensaje, URL base y textos llegan por propiedades (en la
 * aplicación, desde `SUPPORT_WHATSAPP_CONTACT`). Abre el chat en una pestaña nueva con
 * `rel="noopener noreferrer"`.
 *
 * Diseño:
 * - `z-40`: por encima del contenido y de la barra lateral (`z-10`/`z-20`), por debajo de
 *   diálogos, hojas y menús (`z-50`), que lo tapan mientras están abiertos.
 * - En pantallas chicas es un círculo de 48 px sólo con el ícono, para tapar lo menos posible;
 *   desde `sm` muestra también el texto. Respeta el área segura inferior de iOS.
 * - Verde de WhatsApp con ícono y texto oscuros: el blanco sobre `#25D366` no llega al
 *   contraste AA (1.98:1); el `#0b2e22` da 7.4:1.
 * - No se imprime.
 *
 * @param props - Datos del contacto y textos del botón (ver `WhatsAppContactButtonProps`).
 * @returns El enlace flotante, o `null` si el número no tiene formato internacional válido.
 * @throws Nunca lanza: con un número inválido no pinta nada en vez de romper el layout raíz.
 * @example
 * ```tsx
 * <WhatsAppContactButton {...SUPPORT_WHATSAPP_CONTACT} />
 * ```
 */
export function WhatsAppContactButton({
  phoneNumber,
  message,
  baseUrl,
  label,
  ariaLabel,
  className,
}: WhatsAppContactButtonProps) {
  const href = buildWhatsAppUrl(baseUrl, phoneNumber, message);
  if (!href) return null;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={ariaLabel}
      data-testid="whatsapp-contact-button"
      className={cn(
        'fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-40 inline-flex size-12 items-center justify-center gap-2 rounded-full bg-[#25D366] text-[#0b2e22] shadow-lg shadow-black/15 transition-colors outline-none hover:bg-[#20bd5a] focus-visible:ring-[3px] focus-visible:ring-[#0b2e22]/40 focus-visible:ring-offset-2 print:hidden sm:right-6 sm:bottom-[calc(1.5rem+env(safe-area-inset-bottom))] sm:w-auto sm:px-5',
        className,
      )}
    >
      <WhatsAppIcon className="size-6 shrink-0" />
      <span className="sr-only text-sm font-semibold sm:not-sr-only">
        {label}
      </span>
    </a>
  );
}

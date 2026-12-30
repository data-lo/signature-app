/**
 * Clases del esqueleto que comparten los modales de crear y editar un rol personalizado.
 *
 * El catálogo de permisos es largo: con todo el modal creciendo con su contenido, el formulario
 * superaba el alto de la pantalla y los botones "Crear rol"/"Guardar" quedaban fuera de la vista.
 * Ahora el modal mide como mucho el alto visible menos 1 rem por lado (`100dvh`, que descuenta las
 * barras del navegador en móvil) con un tope de 48 rem en monitores altos. El encabezado y el pie
 * quedan fijos (`shrink-0`) y sólo el cuerpo —nombre y permisos— se desplaza (`min-h-0` +
 * `overflow-y-auto`).
 *
 * Es el mismo patrón que ya usan `DirectoryContactFormDialog` y `ShareDocumentDialog`.
 */
export const ROLE_DIALOG_CLASSES = {
  /** `DialogContent`: columna flexible con alto máximo según la pantalla, sin relleno propio. */
  content:
    'flex max-h-[min(calc(100dvh-2rem),48rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl',
  /** `DialogHeader`: fijo arriba. */
  header: 'shrink-0 border-b border-border px-5 py-5 sm:px-7',
  /** `Form`: ocupa el alto restante y deja que el cuerpo se encoja. */
  form: 'flex min-h-0 flex-1 flex-col',
  /** Cuerpo del formulario: lo único que se desplaza. */
  body: 'min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-6 sm:px-7',
  /** `DialogFooter`: fijo abajo; anula los márgenes negativos pensados para el `p-4` del modal. */
  footer: 'mx-0 mb-0 shrink-0 px-5 py-4 sm:px-7',
} as const;

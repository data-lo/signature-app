# Botones de Fírmalo

Las acciones de página, formulario, tabla y diálogo usan `Button`. Un enlace externo con el mismo aspecto usa `ButtonLink`. Para navegar con Next.js se puede aplicar `buttonVariants()` a `Link`.

## Medidas

Todos los botones de acción tienen una altura mínima de 44 px, radio de 8 px, texto de 14 px con peso 600 e iconos de 16 px. El espacio entre icono y texto es de 8 px. El ancho se ajusta al contenido. En un panel estrecho se admite `w-full` y el texto puede ocupar varias líneas.

Los controles de solo icono usan `size="icon"` y miden 44 × 44 px. Los controles dentro de campos, etiquetas y texto usan `icon-input`, `icon-inline` o `inline` para conservar la altura de su contenedor. Los controles de arrastre, colocación y edición sobre el PDF se adaptan al visor.

## Elección de variante

| Variante | Uso | Al pasar el cursor |
| --- | --- | --- |
| `default` | Solicitar firma, Guardar, Continuar, Enviar | Se oscurece el azul de marca |
| `secondary` | Agregar participante, Firmar o Revisar desde una fila | Aumenta el fondo azul suave |
| `outline` | Cancelar, Filtros, Columnas, Directorio | Fondo gris suave |
| `ghost` | Volver, Editar, paginación y menú de fila | Aparece un fondo neutro |
| `destructive-outline` | Abrir un diálogo de eliminación o rechazo | Fondo rojo suave |
| `destructive-ghost` | Quitar un participante o archivo de una lista | Fondo rojo suave |
| `destructive` | Confirmar una eliminación, rechazo o cancelación | Se oscurece el rojo |
| `segment` | Elegir idioma, apariencia o rol de participante | Fondo neutro, con selección persistente mediante `aria-pressed` |
| `link` | Ir a una página del PDF desde el texto | Subrayado |
| `whatsapp` | Contactar a soporte | Se oscurece el verde de WhatsApp |

## Texto, iconos y cursor

- Usa `common.actions.save` y `common.actions.delete` para **Guardar** y **Eliminar**. El contexto va en la sección, la descripción accesible o el diálogo. Usa `saving` y `deleting` durante la operación.
- Deja solo texto en Guardar, Eliminar, Cancelar, Continuar y las confirmaciones. En las tablas, Firmar y Revisar también se leen directamente.
- Usa un icono a la izquierda para iniciar una solicitud, agregar, abrir filtros, descargar, copiar, enviar o ejecutar una firma. El icono es decorativo cuando ya hay texto.
- Reserva los botones de solo icono para acciones reconocibles como cerrar, paginar, controlar el zoom o abrir un menú. Ponles un nombre accesible que identifique el elemento afectado.
- El cursor de mano indica una acción disponible. El icono permanece estable al pasar el cursor. Solo cambia para comunicar un estado real, como carga o copia completada. Usa la mano de arrastre, la cruz de colocación y el cursor de ajuste exclusivamente en sus superficies de interacción.
- Deja colores, tipografía, espaciado interno y estados en el componente compartido. Usa `className` para ubicarlo dentro del contenedor.

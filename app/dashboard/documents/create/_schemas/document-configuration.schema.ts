import type { MessageKey } from '@/lib/i18n/global-translator';
import { z } from 'zod';

/**
 * Los flujos de firma que admite un documento (ver historia "Selección de tipo de firma al crear
 * documentos"; `BIOMETRIC` desde "Mostrar firma biométrica en las opciones de tipo de firma"). Es una decisión del documento completo, no de cada firmante: antes
 * cada SIGNER traía su propio `signatureType` y la combinación producía un tercer flujo mixto
 * (`MIX`) que ningún proceso de firma implementa realmente — con el tipo acá arriba, esa
 * configuración inválida deja de existir por construcción.
 */
export const DOCUMENT_SIGNATURE_TYPES = [
  'SIMPLE',
  'ADVANCED',
  'BIOMETRIC',
] as const;

export type DocumentSignatureType = (typeof DOCUMENT_SIGNATURE_TYPES)[number];

/**
 * Lo que se muestra cuando el documento requiere aprobación pero todavía no se ha elegido a
 * quién se le pide.
 */
export const REVIEWER_REQUIRED_MESSAGE: MessageKey =
  'documentCreate.validation.reviewerRequired';

/**
 * Esquema de la sección "Configuración del documento" (`DocumentConfigurationSection`): el tipo de
 * firma exigido y las tres opciones que modifican cómo se envía el documento a firma. Las
 * booleanas no tienen validación propia — sus restricciones reales son contextuales y se resuelven
 * donde se conoce el contexto:
 *  - `requiresApproval` solo aplica a cuentas ORGANIZATION (ver `RequiresApprovalField`).
 *  - `requiresOrder` solo se puede ordenar visualmente con dos o más firmantes.
 *  - `includeMeAsSigner` participa de la regla cruzada del esquema compuesto.
 *
 * La única excepción es `reviewerUserId`, cuya restricción sí es expresable aquí porque depende
 * de otro campo de esta misma sección y de nada más: exigir un aprobador cuando —y sólo
 * cuando— el documento requiere aprobación (ver el `superRefine` de abajo).
 *
 * `requiresOrder` e `includeMeAsSigner` se **renderizan** en `DocumentParticipantsSection`, e
 * `isIndexable` en la card que acompaña al botón de enviar: ninguno en la sección que da nombre a
 * este esquema. Se quedan acá a propósito: el esquema compuesto aplana
 * ambos objetos (`.extend(shape)`), así que repartir los campos entre uno y otro no cambiaría ni
 * los valores del formulario ni el payload — solo produciría un diff sin efecto. Lo que decide en
 * qué acordeón aparece cada control es dónde se monta su componente.
 */
export const documentConfigurationSchema = z
  .object({
    signatureType: z.enum(DOCUMENT_SIGNATURE_TYPES).nullable(),
    /** Aplica a todos los firmantes cuando el documento usa firma avanzada. */
    requiresTwoFactorAuth: z.boolean(),
    requiresApproval: z.boolean(),
    /**
     * Usuario que aprobará el documento antes de que salga a firma (historia "Implementar flujo de
     * aprobación previo al proceso de firma"). `null` mientras no se haya elegido, que es el único
     * valor válido con la aprobación desactivada.
     */
    reviewerUserId: z.string().nullable(),
    includeMeAsSigner: z.boolean(),
    requiresOrder: z.boolean(),
    /**
     * Si el documento entra a Búsqueda Inteligente (ver `SmartSearchCard`). Antes no era un
     * campo del formulario sino la respuesta a un modal que se interponía al pulsar "Enviar";
     * ahora es una casilla más, visible junto al botón, y por eso vive con el resto de los
     * valores que el usuario captura.
     */
    isIndexable: z.boolean(),
    /**
     * Si los firmantes reciben un recordatorio diario mientras les toque firmar (ver
     * `RemindersEnabledField`). Independiente de `isIndexable`: se ofrece y se envía aunque la
     * organización tenga apagada la Búsqueda Inteligente.
     */
    remindersEnabled: z.boolean(),
  })
  .superRefine((values, ctx) => {
    /**
     * Sin aprobador no hay a quién pedirle la aprobación: el documento quedaría esperando a nadie.
     * La regla es del formulario y no del selector porque el selector puede no estar en pantalla
     * —la sección contraída, o la consulta sin resultados— y aun así el envío debe rechazarse. El
     * backend la vuelve a aplicar (`reviewerUserId` es obligatorio en su DTO); ésta sólo evita el
     * viaje.
     */
    if (values.requiresApproval && !values.reviewerUserId) {
      ctx.addIssue({
        code: 'custom',
        message: REVIEWER_REQUIRED_MESSAGE,
        path: ['reviewerUserId'],
      });
    }
  });

export type DocumentConfigurationFormValues = z.infer<
  typeof documentConfigurationSchema
>;

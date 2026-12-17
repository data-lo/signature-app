import { z } from 'zod';
import { formatPersonName } from '@/lib/format-person-name';

/**
 * Nombre o apellido, ya normalizado: cada palabra con inicial mayúscula, sin espacios sobrantes.
 *
 * La normalización vive en el esquema y no sólo en el `onBlur` del campo porque el `onBlur` no
 * se dispara en todos los caminos de envío —Enter sin salir del campo, autocompletado del
 * navegador, pegar y enviar— y en esos casos se mandaba el valor tal cual se tecleó. Acá se
 * aplica sobre lo que de verdad se envía.
 *
 * El `trim()` va antes del `min(1)` para que un campo de puros espacios se rechace como vacío,
 * que es lo que es.
 */
const personNameSchema = (message: string) =>
  z.string().trim().min(1, message).transform(formatPersonName);

/** Mismo texto que responde el backend cuando el registro llega sin aceptar los términos. */
export const TERMS_REQUIRED_MESSAGE = 'auth.validation.termsRequired';

export const registerSchema = z
  .object({
    firstName: personNameSchema('auth.validation.firstNameRequired'),
    lastName: personNameSchema('auth.validation.lastNameRequired'),
    email: z
      .string()
      .min(1, 'auth.validation.emailRequired')
      .email('auth.validation.emailInvalid'),
    nationalId: z.string().length(18, 'auth.validation.nationalIdLength'),
    taxId: z
      .string()
      .min(12, 'auth.validation.taxIdLength')
      .max(13, 'auth.validation.taxIdLength')
      .regex(/^[A-Za-z0-9]+$/, 'auth.validation.taxIdAlphanumeric'),
    password: z
      .string()
      .min(8, 'auth.validation.passwordMinLength'),
    confirmPassword: z.string().min(1, 'auth.validation.confirmPassword'),
    /**
     * Casilla "Acepto los términos y condiciones". Es lo único de la aceptación que viaja al
     * backend: la fecha y la versión las registra el servidor al crear el usuario.
     *
     * `refine` y no `z.literal(true)`: con el literal, la casilla desmarcada mostraría el mensaje
     * genérico de zod ("Invalid literal value") en vez del nuestro.
     */
    acceptedTerms: z
      .boolean()
      .refine((accepted) => accepted, TERMS_REQUIRED_MESSAGE),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'auth.validation.passwordsMismatch',
    path: ['confirmPassword'],
  });

/** Lo que se teclea en el formulario (sin normalizar todavía). */
export type RegisterFormValues = z.input<typeof registerSchema>;

/** Lo que sale del esquema y viaja al backend, ya con el nombre y el apellido normalizados. */
export type RegisterValues = z.output<typeof registerSchema>;

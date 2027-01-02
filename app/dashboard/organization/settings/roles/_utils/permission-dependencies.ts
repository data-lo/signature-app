import type { AppLocale } from '@/i18n/config';
import { permissionDescription } from '@/lib/i18n/permission-labels';
import { translate, type MessageKey, type Translate } from '@/lib/i18n/global-translator';
import type { RolePermission } from '@/lib/api/organization-roles';

/**
 * Rótulos propios de la app para permisos cuya descripción de catálogo no distingue bien dos
 * opciones hermanas. Las de `BILLING.*` vienen del servidor como textos largos y parecidos; quien
 * arma un rol necesita leer de un vistazo cuál sólo consulta y cuál administra.
 */
export const PERMISSION_LABEL_OVERRIDES: Readonly<Record<string, MessageKey>> = {
  'BILLING.READ': 'permissions.overrides.BILLING_READ',
  'BILLING.MANAGE': 'permissions.overrides.BILLING_MANAGE',
};

/**
 * Permisos que no tienen sentido sin otro: la clave es el permiso dependiente y el valor, los que
 * requiere. Administrar la facturación sin poder consultarla dejaría al rol sin acceso a la
 * pantalla donde se administra, porque esa pantalla exige `BILLING.READ`.
 */
export const PERMISSION_DEPENDENCIES: Readonly<
  Record<string, readonly string[]>
> = {
  'BILLING.MANAGE': ['BILLING.READ'],
};

/** Resultado de aplicar un clic sobre un permiso respetando sus dependencias. */
export interface PermissionToggleResult {
  /** Selección resultante, sin duplicados y en el orden en que se fue armando. */
  keys: string[];
  /** Dependientes que se desmarcaron por arrastre al quitar uno de sus requisitos. */
  releasedDependents: string[];
}

/**
 * Devuelve el rótulo visible de un permiso: el propio de la app si existe, si no la descripción
 * que manda el catálogo del servidor.
 *
 * @param permission - Permiso del catálogo estático.
 * @param locale - Idioma de la interfaz; por omisión, español.
 * @param t - Traductor; por omisión, el global.
 * @returns Texto a mostrar junto al checkbox.
 * @throws Nunca lanza.
 * @example
 * permissionLabelOf({ key: 'BILLING.READ', description: 'CONSULTAR PLAN…' } as RolePermission);
 * // → 'Consultar facturación'
 */
export function permissionLabelOf(
  permission: RolePermission,
  locale: AppLocale = 'es',
  t: Translate = translate,
): string {
  const override = PERMISSION_LABEL_OVERRIDES[permission.key];
  return override ? t(override) : permissionDescription(permission, locale, t);
}

/**
 * Lista, en forma transitiva, los permisos que `key` requiere para tener efecto.
 *
 * @param key - Clave del permiso.
 * @returns Claves requeridas, sin incluir `key`.
 * @throws Nunca lanza; los ciclos se cortan porque cada clave se visita una sola vez.
 * @example
 * requiredPermissionsOf('BILLING.MANAGE'); // → ['BILLING.READ']
 */
export function requiredPermissionsOf(key: string): string[] {
  const visited = new Set<string>([key]);
  const pending = [...(PERMISSION_DEPENDENCIES[key] ?? [])];
  const required: string[] = [];
  while (pending.length > 0) {
    const next = pending.shift() as string;
    if (visited.has(next)) continue;
    visited.add(next);
    required.push(next);
    pending.push(...(PERMISSION_DEPENDENCIES[next] ?? []));
  }
  return required;
}

/**
 * Lista, en forma transitiva, los permisos que dependen de `key` y dejan de tener efecto sin él.
 *
 * @param key - Clave del permiso requerido.
 * @returns Claves dependientes, sin incluir `key`.
 * @throws Nunca lanza.
 * @example
 * dependentPermissionsOf('BILLING.READ'); // → ['BILLING.MANAGE']
 */
export function dependentPermissionsOf(key: string): string[] {
  return Object.keys(PERMISSION_DEPENDENCIES).filter(
    (candidate) =>
      candidate !== key && requiredPermissionsOf(candidate).includes(key),
  );
}

/**
 * Aplica un clic sobre un permiso: al marcarlo agrega también lo que requiere; al desmarcarlo
 * quita también lo que depende de él y lo reporta para poder explicarlo en la interfaz.
 *
 * @param selectedKeys - Selección actual.
 * @param key - Permiso sobre el que se hizo clic.
 * @param checked - `true` si quedó marcado.
 * @returns La nueva selección y los dependientes desmarcados por arrastre.
 * @throws Nunca lanza.
 * @example
 * applyPermissionToggle([], 'BILLING.MANAGE', true);
 * // → { keys: ['BILLING.MANAGE', 'BILLING.READ'], releasedDependents: [] }
 * applyPermissionToggle(['BILLING.READ', 'BILLING.MANAGE'], 'BILLING.READ', false);
 * // → { keys: [], releasedDependents: ['BILLING.MANAGE'] }
 */
export function applyPermissionToggle(
  selectedKeys: readonly string[],
  key: string,
  checked: boolean,
): PermissionToggleResult {
  if (checked) {
    const keys = [...selectedKeys];
    for (const candidate of [key, ...requiredPermissionsOf(key)]) {
      if (!keys.includes(candidate)) keys.push(candidate);
    }
    return { keys, releasedDependents: [] };
  }

  const releasedDependents = dependentPermissionsOf(key).filter((dependent) =>
    selectedKeys.includes(dependent),
  );
  const removed = new Set([key, ...releasedDependents]);
  return {
    keys: selectedKeys.filter((selected) => !removed.has(selected)),
    releasedDependents,
  };
}

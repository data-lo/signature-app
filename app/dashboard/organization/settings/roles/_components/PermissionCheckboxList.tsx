'use client';

import { useTranslate } from '@/lib/i18n/use-translate';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import type { RolePermission } from '@/lib/api/organization-roles';
import {
  applyPermissionToggle,
  permissionLabelOf,
  requiredPermissionsOf,
} from '../_utils/permission-dependencies';

interface PermissionCheckboxListProps {
  /**
   * Catálogo estático a ofrecer, con su descripción real. Se recibe de afuera —normalmente los
   * permisos del rol ADMIN, que trae el catálogo casi completo— en vez de duplicar aquí unas
   * descripciones que ya viven del lado del servidor.
   */
  availablePermissions: RolePermission[];
  selectedKeys: string[];
  onChange: (keys: string[]) => void;
  disabled?: boolean;
}

/**
 * Selector múltiple de los permisos del catálogo estático para un rol personalizado. Distinto de
 * `RolePermissionsPreview` (de solo lectura, para previsualizar un rol ya fijo antes de
 * asignarlo): aquí se eligen los permisos que el rol va a otorgar.
 *
 * Cada opción se rotula SÓLO con un texto de negocio: la descripción del catálogo o, para los
 * permisos con rótulo propio (`BILLING.*`), el de `PERMISSION_LABEL_OVERRIDES`. La clave técnica
 * sigue siendo lo que se envía al backend y lo que liga el checkbox con su etiqueta, pero no se
 * muestra.
 *
 * Respeta `PERMISSION_DEPENDENCIES`: marcar un permiso marca lo que requiere, y desmarcar un
 * requisito desmarca lo que depende de él y lo explica en un aviso anunciado a lectores de
 * pantalla.
 *
 * @param props - Catálogo disponible, selección actual, callback de cambio y bandera de bloqueo.
 * @returns La lista de checkboxes, o un aviso si el catálogo llegó vacío.
 * @throws Nunca lanza.
 * @example
 * <PermissionCheckboxList
 *   availablePermissions={adminRole.permissions}
 *   selectedKeys={field.value}
 *   onChange={field.onChange}
 * />
 */
export default function PermissionCheckboxList({
  availablePermissions,
  selectedKeys,
  onChange,
  disabled,
}: PermissionCheckboxListProps) {
  const t = useTranslations('organization.roles.checkboxes');
  const tr = useTranslate();
  const locale = useLocale();
  const [dependencyNotice, setDependencyNotice] = useState<string | null>(null);

  const staticPermissions = availablePermissions.filter(
    (permission) => permission.isStaticCatalog,
  );

  /**
   * Busca el rótulo visible de una clave dentro del catálogo ofrecido.
   *
   * @param key - Clave del permiso.
   * @returns Su rótulo, o la propia clave si no está en el catálogo.
   * @throws Nunca lanza.
   * @example
   * labelOfKey('BILLING.READ'); // → 'Consultar facturación'
   */
  function labelOfKey(key: string): string {
    const permission = staticPermissions.find((item) => item.key === key);
    return permission ? permissionLabelOf(permission, locale, tr) : key;
  }

  /**
   * Aplica el clic con sus dependencias y arma el aviso si hubo desmarcado por arrastre.
   *
   * @param key - Permiso sobre el que se hizo clic.
   * @param checked - `true` si quedó marcado.
   * @returns Nada; notifica la nueva selección por `onChange`.
   * @throws Nunca lanza.
   * @example
   * toggle('BILLING.READ', false);
   */
  function toggle(key: string, checked: boolean) {
    const { keys, releasedDependents } = applyPermissionToggle(
      selectedKeys,
      key,
      checked,
    );
    setDependencyNotice(
      releasedDependents.length > 0
        ? t('releasedNotice', {
            released: releasedDependents
              .map((dependent) => `«${labelOfKey(dependent)}»`)
              .join(', '),
            required: labelOfKey(key),
          })
        : null,
    );
    onChange(keys);
  }

  if (staticPermissions.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {t('loadError')}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {staticPermissions.map((permission) => {
        const inputId = `permission-${permission.key}`;
        const requirements = requiredPermissionsOf(permission.key);
        const hintId = requirements.length > 0 ? `${inputId}-hint` : undefined;
        return (
          <div
            key={permission.key}
            className="group/field flex items-start gap-2"
          >
            <Checkbox
              id={inputId}
              checked={selectedKeys.includes(permission.key)}
              onCheckedChange={(checked) =>
                toggle(permission.key, checked === true)
              }
              disabled={disabled}
              aria-describedby={hintId}
            />
            <div className="flex flex-col gap-0.5">
              <Label htmlFor={inputId} className="font-normal leading-snug">
                {permissionLabelOf(permission, locale, tr)}
              </Label>
              {hintId && (
                <p id={hintId} className="text-xs text-muted-foreground">
                  {t('includes', {
                    requirements: requirements
                      .map((key) => `«${labelOfKey(key)}»`)
                      .join(', '),
                  })}
                </p>
              )}
            </div>
          </div>
        );
      })}
      <p
        role="status"
        aria-live="polite"
        className="text-xs text-muted-foreground empty:hidden"
      >
        {dependencyNotice}
      </p>
    </div>
  );
}

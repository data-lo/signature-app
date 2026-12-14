import type { RolePermission } from '@/lib/api/organization-roles';
import {
  applyPermissionToggle,
  dependentPermissionsOf,
  permissionLabelOf,
  requiredPermissionsOf,
} from './permission-dependencies';

describe('permission-dependencies', () => {
  it('rotula los permisos de facturación con textos propios y el resto con su descripción', () => {
    const permission = (key: string, description: string) =>
      ({ key, description }) as RolePermission;

    expect(
      permissionLabelOf(permission('BILLING.READ', 'CONSULTAR EL PLAN')),
    ).toBe('Consultar facturación');
    expect(
      permissionLabelOf(permission('BILLING.MANAGE', 'ADMINISTRAR EL PLAN')),
    ).toBe('Administrar facturación');
    expect(
      permissionLabelOf(permission('MEMBER.INVITE', 'Invitar miembros')),
    ).toBe('Invitar miembros');
  });

  it('sabe que administrar facturación requiere consultarla', () => {
    expect(requiredPermissionsOf('BILLING.MANAGE')).toEqual(['BILLING.READ']);
    expect(dependentPermissionsOf('BILLING.READ')).toEqual(['BILLING.MANAGE']);
    expect(requiredPermissionsOf('MEMBER.INVITE')).toEqual([]);
  });

  it('al marcar Administrar facturación agrega Consultar facturación', () => {
    expect(
      applyPermissionToggle(['MEMBER.INVITE'], 'BILLING.MANAGE', true),
    ).toEqual({
      keys: ['MEMBER.INVITE', 'BILLING.MANAGE', 'BILLING.READ'],
      releasedDependents: [],
    });
  });

  it('no duplica Consultar si ya estaba marcado', () => {
    expect(
      applyPermissionToggle(['BILLING.READ'], 'BILLING.MANAGE', true).keys,
    ).toEqual(['BILLING.READ', 'BILLING.MANAGE']);
  });

  it('al desmarcar Consultar con Administrar activo desmarca ambos y lo reporta', () => {
    expect(
      applyPermissionToggle(
        ['BILLING.READ', 'BILLING.MANAGE', 'MEMBER.INVITE'],
        'BILLING.READ',
        false,
      ),
    ).toEqual({
      keys: ['MEMBER.INVITE'],
      releasedDependents: ['BILLING.MANAGE'],
    });
  });

  it('al desmarcar Administrar conserva Consultar', () => {
    expect(
      applyPermissionToggle(
        ['BILLING.READ', 'BILLING.MANAGE'],
        'BILLING.MANAGE',
        false,
      ),
    ).toEqual({ keys: ['BILLING.READ'], releasedDependents: [] });
  });

  it('desmarcar Consultar sin Administrar activo no reporta nada', () => {
    expect(
      applyPermissionToggle(['BILLING.READ'], 'BILLING.READ', false),
    ).toEqual({ keys: [], releasedDependents: [] });
  });
});

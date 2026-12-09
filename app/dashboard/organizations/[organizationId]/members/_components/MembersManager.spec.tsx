import userEvent from '@testing-library/user-event';
import type { PermissionKey } from '@/lib/authorization/authorization.types';
import { renderWithProviders, screen, waitFor } from '@/test-utils';
import { useOrganizationRoles } from '@/lib/hooks/useOrganizationRoles';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { updateOrganizationMemberRoleAction } from '@/app/server-actions/organizations/update-organization-member-role.server-action';
import { removeOrganizationMemberAction } from '@/app/server-actions/organizations/remove-organization-member.server-action';
import type { ActiveAccount } from '@/lib/store/types/auth-store.types';
import type { OrganizationMember } from '@/lib/api/organization-members';
import MembersManager from './MembersManager';

const mockRefresh = jest.fn();

jest.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));
// Invitar y editar rol piden los roles de la ORGANIZACIÓN, no sólo los de sistema.
jest.mock('@/lib/hooks/useOrganizationRoles');
jest.mock(
  '@/app/server-actions/organizations/update-organization-member-role.server-action',
  () => ({ updateOrganizationMemberRoleAction: jest.fn() }),
);
jest.mock(
  '@/app/server-actions/organizations/remove-organization-member.server-action',
  () => ({ removeOrganizationMemberAction: jest.fn() }),
);
jest.mock(
  '@/app/server-actions/organizations/invite-organization-member.server-action',
  () => ({ inviteOrganizationMemberAction: jest.fn() }),
);

const mockedUseOrganizationRoles = useOrganizationRoles as jest.Mock;
const mockedUpdateRole = updateOrganizationMemberRoleAction as jest.Mock;
const mockedRemoveMember = removeOrganizationMemberAction as jest.Mock;

const ORG_ACCOUNT: ActiveAccount = {
  id: 'org-account-1',
  accountType: 'ORGANIZATION',
  organizationId: 'org-1',
  roleId: 'admin-role-1',
};

const MEMBERS: OrganizationMember[] = [
  {
    accountId: 'account-1',
    userId: 'user-1',
    email: 'miembro@empresa.com',
    taxId: 'XAXX010101000',
    role: { id: 'member-role-1', name: 'MEMBER' },
    joinedAt: '2023-10-25T10:00:00Z',
    status: 'active',
    isActive: true,
    permissions: [],
  },
];

/**
 * El catálogo que devuelve `GET /organizations/:id/roles`: los roles de sistema —OWNER entre
 * ellos— más los propios de la organización. Se monta con OWNER y con un rol personalizado a
 * propósito: son los dos casos que el selector de "Editar rol" trataba mal cuando pedía el
 * catálogo de sistema.
 */
const ORGANIZATION_ROLES = [
  { id: 'admin-role-1', name: 'ADMIN', isSystemRole: true, permissions: [] },
  { id: 'member-role-1', name: 'MEMBER', isSystemRole: true, permissions: [] },
  { id: 'owner-role-1', name: 'OWNER', isSystemRole: true, permissions: [] },
  { id: 'custom-role-1', name: 'Aprobador', isSystemRole: false, permissions: [] },
];

/**
 * Por defecto se monta con `MEMBER.READ` y `MEMBER.INVITE`: es el rol que llega a esta pantalla
 * pudiendo dar de alta, que es el caso que ejercitan casi todas las pruebas. Las que miran el
 * otro lado pasan sólo `MEMBER.READ`.
 */
function renderManager(
  memberPermissions: readonly PermissionKey[] = ['MEMBER.READ', 'MEMBER.INVITE'],
) {
  return renderWithProviders(
    <MembersManager
      organizationId="org-1"
      members={MEMBERS}
    />,
    { permissions: memberPermissions },
  );
}

/** El menú de acciones de la única fila. Lleva nombre accesible porque la fila tiene más de un botón. */
const rowActions = () =>
  screen.getByRole('button', { name: 'Acciones de miembro@empresa.com' });

describe('MembersManager', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedUseOrganizationRoles.mockImplementation(() => ({
      data: ORGANIZATION_ROLES,
      isPending: false,
      isError: false,
      isSuccess: true,
    }));
    mockedUpdateRole.mockResolvedValue({ ok: true });
    mockedRemoveMember.mockResolvedValue({ ok: true });
    useAuthStore.setState({ activeAccount: ORG_ACCOUNT });
  });

  it('renderiza los miembros que le llegan sin volver a pedirlos', () => {
    renderManager();

    expect(screen.getByText('miembro@empresa.com')).toBeInTheDocument();
    expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('editar rol: llama al Server Action con la membresía, la organización y el rol nuevo', async () => {
    const user = userEvent.setup();
    renderManager();

    await user.click(rowActions());
    await user.click(
      await screen.findByRole('menuitem', { name: /editar rol/i }),
    );

    const roleSelect = await screen.findByRole('combobox', { name: /rol/i });
    roleSelect.focus();
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('option', { name: 'ADMINISTRADOR' }));
    await user.click(screen.getByRole('button', { name: /guardar/i }));

    await waitFor(() => {
      expect(mockedUpdateRole).toHaveBeenCalledWith(
        'account-1',
        'org-1',
        'admin-role-1',
      );
    });
  });

  /**
   * El refresco no es cosmético: `revalidatePath` invalida el caché del servidor, pero es
   * `router.refresh()` lo que hace que ESTA vista vuelva a pedir su render. Sin él, la tabla
   * seguiría mostrando el estado anterior después de una mutación correcta.
   */
  it('tras una mutación correcta refresca la ruta para traer los datos del servidor', async () => {
    const user = userEvent.setup();
    renderManager();

    await user.click(rowActions());
    await user.click(
      await screen.findByRole('menuitem', { name: /desactivar/i }),
    );
    expect(
      await screen.findByText(/perderá el acceso inmediatamente/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^desactivar$/i }));

    await waitFor(() => {
      expect(mockedRemoveMember).toHaveBeenCalledWith('account-1', 'org-1');
    });
    await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
  });

  /** Si el backend rechaza, no se refresca: no hay nada nuevo que traer y el aviso lo explica. */
  it('ante un rechazo del backend no refresca la ruta', async () => {
    mockedRemoveMember.mockResolvedValue({
      ok: false,
      message: 'No puedes desactivar al último administrador',
    });
    const user = userEvent.setup();
    renderManager();

    await user.click(rowActions());
    await user.click(
      await screen.findByRole('menuitem', { name: /desactivar/i }),
    );
    await user.click(
      await screen.findByRole('button', { name: /^desactivar$/i }),
    );

    await waitFor(() => expect(mockedRemoveMember).toHaveBeenCalled());
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  /**
   * Asignar etiquetas del catálogo a una membresía dejó de estar disponible desde aquí: no basta
   * con que la entrada del menú no se dibuje, tampoco debe quedar el modal que abría.
   */
  it('no ofrece ya asignar etiquetas del catálogo', async () => {
    const user = userEvent.setup();
    renderManager();

    await user.click(rowActions());

    expect(
      await screen.findByRole('menuitem', { name: /editar rol/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('menuitem', { name: /etiquetas del catálogo/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/no otorgan accesos/i)).not.toBeInTheDocument();
  });

  /**
   * La vista de miembros dados de baja se retiró de la interfaz. No basta con que el conmutador
   * no se dibuje: no debe quedar ningún control ni texto que la ofrezca, porque el parámetro de
   * URL que la sostenía ya no existe y el servidor tampoco devuelve esas membresías.
   */
  it('no ofrece ya mostrar a los miembros dados de baja', () => {
    renderManager();

    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('checkbox', { name: /dados de baja/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/dados de baja/i)).not.toBeInTheDocument();
  });

  /**
   * Historia "Unificar invitaciones de miembros": invitar es el único camino de alta, también
   * cuando ya hay miembros en la tabla.
   */
  it('ofrece sólo invitar miembros junto a la tabla, sin alta directa', () => {
    renderManager();

    expect(
      screen.getByRole('button', { name: /invitar miembro/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /agregar miembro/i }),
    ).not.toBeInTheDocument();
  });

  it('a quien sólo puede leer no le ofrece ninguna acción', () => {
    renderManager(['MEMBER.READ']);

    // La lista se sigue viendo: tiene permiso de lectura, que es como llegó hasta acá.
    expect(screen.getByText('miembro@empresa.com')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /invitar miembro/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', {
        name: 'Acciones de miembro@empresa.com',
      }),
    ).not.toBeInTheDocument();
  });

  /**
   * Quien se suma a la organización nace MIEMBRO mientras nadie diga otra cosa: es el rol mínimo
   * del catálogo, y dejar el selector vacío obligaba a elegir a mano en cada alta —con el riesgo
   * de que el clic cayera en un rol que administra—. El tag que se ve es `MIEMBRO`; lo que viaja
   * al backend sigue siendo el id del rol `MEMBER`.
   */
  describe('rol predeterminado', () => {
    it('propone MIEMBRO al invitar a alguien que todavía no se registró', async () => {
      const user = userEvent.setup();
      renderManager();

      await user.click(screen.getByRole('button', { name: /invitar miembro/i }));

      const roleSelect = await screen.findByRole('combobox', { name: /rol/i });
      await waitFor(() => expect(roleSelect).toHaveTextContent('MIEMBRO'));
    });
  });

});

import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen, waitFor, within } from '@/test-utils';
import {
  createOrganizationRoleRequest,
  type RolePermission,
} from '@/lib/api/organization-roles';
import CreateOrganizationRoleModal from './CreateOrganizationRoleModal';

jest.mock('@/lib/api/organization-roles', () => ({
  ...jest.requireActual('@/lib/api/organization-roles'),
  createOrganizationRoleRequest: jest.fn(),
}));

const mockedCreate = createOrganizationRoleRequest as jest.Mock;

/** Un catálogo largo, como el real: es lo que hacía crecer el modal fuera de la pantalla. */
const PERMISSIONS: RolePermission[] = Array.from({ length: 30 }, (_, index) => ({
  id: `permission-${index}`,
  key: `DOCUMENT.ACTION_${index}`,
  resource: 'DOCUMENT',
  action: `ACTION_${index}`,
  scope: 'ORGANIZATION',
  description: `Permiso ${index}`,
  isStaticCatalog: true,
}));

async function openModal() {
  const user = userEvent.setup();
  renderWithProviders(
    <CreateOrganizationRoleModal
      organizationId="org-1"
      availablePermissions={PERMISSIONS}
    />,
  );
  await user.click(screen.getByRole('button', { name: 'Crear' }));
  const dialog = await screen.findByRole('dialog');
  return { user, dialog };
}

beforeEach(() => {
  mockedCreate.mockReset();
  mockedCreate.mockResolvedValue({});
});

describe('CreateOrganizationRoleModal', () => {
  it('limita el alto del modal a la pantalla y sólo desplaza el cuerpo', async () => {
    const { dialog } = await openModal();

    expect(dialog).toHaveClass(
      'flex',
      'flex-col',
      'overflow-hidden',
      'max-h-[min(calc(100dvh-2rem),48rem)]',
    );
    const body = dialog.querySelector('[data-slot="role-dialog-body"]')!;
    expect(body).toHaveClass('min-h-0', 'flex-1', 'overflow-y-auto');
    expect(within(body as HTMLElement).getByLabelText('Nombre')).toBeInTheDocument();
    expect(
      within(body as HTMLElement).getAllByRole('checkbox').length,
    ).toBeGreaterThan(0);
  });

  it('deja el encabezado y los botones fuera del área que se desplaza', async () => {
    const { dialog } = await openModal();
    const body = dialog.querySelector('[data-slot="role-dialog-body"]')!;

    const title = within(dialog).getByText('Crear rol personalizado');
    const footer = dialog.querySelector('[data-slot="dialog-footer"]')!;
    expect(body.contains(title)).toBe(false);
    expect(body.contains(footer)).toBe(false);
    expect(footer).toHaveClass('shrink-0');
    expect(
      within(footer as HTMLElement).getByRole('button', { name: 'Crear' }),
    ).toHaveAttribute('type', 'submit');
  });

  it('sigue creando el rol con el nombre y los permisos elegidos', async () => {
    const { user, dialog } = await openModal();

    await user.type(within(dialog).getByLabelText('Nombre'), 'Aprobador');
    await user.click(within(dialog).getAllByRole('checkbox')[0]);
    const footer = dialog.querySelector('[data-slot="dialog-footer"]')!;
    await user.click(
      within(footer as HTMLElement).getByRole('button', { name: 'Crear' }),
    );

    await waitFor(() =>
      expect(mockedCreate).toHaveBeenCalledWith('org-1', {
        name: 'Aprobador',
        permissionKeys: [PERMISSIONS[0].key],
      }),
    );
  });
});

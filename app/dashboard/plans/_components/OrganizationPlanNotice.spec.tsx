import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/test-utils';
import { useOrganizationPlanAccess } from '@/lib/hooks/useOrganizationPlanAccess';
import OrganizationPlanNotice from './OrganizationPlanNotice';

jest.mock('@/lib/hooks/useOrganizationPlanAccess');
const mockAccess = jest.mocked(useOrganizationPlanAccess);

describe('OrganizationPlanNotice', () => {
  it('muestra el aviso cuando la organización no tiene plan', () => {
    mockAccess.mockReturnValue('locked');
    renderWithProviders(<OrganizationPlanNotice />);

    expect(screen.getByRole('alert')).toHaveTextContent('Esta organización todavía no tiene un plan.');
  });

  it.each(['unlocked', 'loading'] as const)('no muestra el aviso con acceso %s', (access) => {
    mockAccess.mockReturnValue(access);
    renderWithProviders(<OrganizationPlanNotice />);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

import { render, screen } from '@testing-library/react';
import SettingsPageContainer, {
  SETTINGS_PAGE_MAX_WIDTH_CLASS,
} from './SettingsPageContainer';

describe('SettingsPageContainer', () => {
  it('centra el contenido con el ancho máximo común y ocupa todo el ancho por debajo de él', () => {
    render(
      <SettingsPageContainer>
        <p>Contenido</p>
      </SettingsPageContainer>,
    );

    const container = screen.getByText('Contenido').parentElement!;
    expect(container).toHaveAttribute('data-slot', 'settings-page-container');
    expect(container).toHaveClass(
      'mx-auto',
      'w-full',
      'min-w-0',
      'flex',
      'flex-col',
      'gap-6',
      SETTINGS_PAGE_MAX_WIDTH_CLASS,
    );
  });

  it('combina las clases extra y pasa el resto de props al div', () => {
    render(
      <SettingsPageContainer className="pb-10" id="settings" aria-label="Ajustes">
        <p>Contenido</p>
      </SettingsPageContainer>,
    );

    const container = screen.getByLabelText('Ajustes');
    expect(container).toHaveAttribute('id', 'settings');
    expect(container).toHaveClass('pb-10', 'mx-auto');
  });
});

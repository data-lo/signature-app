import { render, screen } from '@testing-library/react';
import { PageHeader } from './page-header';

describe('PageHeader', () => {
  it('pinta el título como encabezado principal y la descripción debajo', () => {
    render(<PageHeader title="Planes" description="Elige tu plan." />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Planes' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Elige tu plan.')).toBeInTheDocument();
  });

  it('sin descripción ni acciones sólo pinta el título', () => {
    const { container } = render(<PageHeader title="Planes" />);

    expect(container.querySelectorAll('p')).toHaveLength(0);
    expect(container.querySelectorAll('button')).toHaveLength(0);
  });

  it('muestra las acciones junto al título', () => {
    render(
      <PageHeader title="Directorio" actions={<button>Crear contacto</button>} />,
    );

    expect(
      screen.getByRole('button', { name: 'Crear contacto' }),
    ).toBeInTheDocument();
  });
});

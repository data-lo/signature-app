import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PdfViewerToolbar, {
  parsePageInput,
  type PdfViewerToolbarProps,
} from './PdfViewerToolbar';

function renderToolbar(overrides: Partial<PdfViewerToolbarProps> = {}) {
  const props: PdfViewerToolbarProps = {
    currentPage: 2,
    pageCount: 5,
    onPageChange: jest.fn(),
    zoom: 1,
    canZoomIn: true,
    canZoomOut: true,
    isFitWidth: true,
    onZoomIn: jest.fn(),
    onZoomOut: jest.fn(),
    onFitWidth: jest.fn(),
    ...overrides,
  };
  const view = render(<PdfViewerToolbar {...props} />);
  return { ...view, props };
}

describe('parsePageInput', () => {
  it('acepta enteros dentro de rango', () => {
    expect(parsePageInput(' 3 ', 5)).toBe(3);
  });

  it.each(['0', '6', '2.5', 'abc', ''])('rechaza "%s"', (value) => {
    expect(parsePageInput(value, 5)).toBeNull();
  });
});

describe('PdfViewerToolbar', () => {
  it('muestra la hoja actual, el total y el zoom con nombres accesibles', () => {
    renderToolbar({ zoom: 1.25, isFitWidth: false });

    expect(
      screen.getByRole('toolbar', { name: /controles del documento/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /página actual/i })).toHaveValue(
      '2',
    );
    expect(screen.getByText('de 5')).toBeInTheDocument();
    expect(screen.getByText('125%')).toBeInTheDocument();
  });

  it('anterior y siguiente navegan una hoja', async () => {
    const { props } = renderToolbar();

    await userEvent.click(
      screen.getByRole('button', { name: /página siguiente/i }),
    );
    await userEvent.click(
      screen.getByRole('button', { name: /página anterior/i }),
    );

    expect(props.onPageChange).toHaveBeenNthCalledWith(1, 3);
    expect(props.onPageChange).toHaveBeenNthCalledWith(2, 1);
  });

  it('deshabilita anterior en la primera hoja y siguiente en la última', () => {
    const { rerender, props } = renderToolbar({ currentPage: 1 });
    expect(
      screen.getByRole('button', { name: /página anterior/i }),
    ).toHaveAttribute('aria-disabled', 'true');
    expect(
      screen.getByRole('button', { name: /página siguiente/i }),
    ).not.toHaveAttribute('aria-disabled', 'true');

    rerender(<PdfViewerToolbar {...props} currentPage={5} />);
    expect(
      screen.getByRole('button', { name: /página anterior/i }),
    ).not.toHaveAttribute('aria-disabled', 'true');
    expect(
      screen.getByRole('button', { name: /página siguiente/i }),
    ).toHaveAttribute('aria-disabled', 'true');
  });

  it('un botón deshabilitado sigue enfocable pero no actúa', async () => {
    const { props } = renderToolbar({ currentPage: 5 });
    const next = screen.getByRole('button', { name: /página siguiente/i });

    next.focus();
    await userEvent.keyboard('{Enter}');
    await userEvent.click(next);

    expect(next).toHaveFocus();
    expect(props.onPageChange).not.toHaveBeenCalled();
  });

  it('con una sola hoja no hay a dónde navegar', () => {
    renderToolbar({ currentPage: 1, pageCount: 1 });

    expect(
      screen.getByRole('button', { name: /página anterior/i }),
    ).toHaveAttribute('aria-disabled', 'true');
    expect(
      screen.getByRole('button', { name: /página siguiente/i }),
    ).toHaveAttribute('aria-disabled', 'true');
  });

  it('salta a la hoja escrita al pulsar Enter', async () => {
    const { props } = renderToolbar();
    const input = screen.getByRole('textbox', { name: /página actual/i });

    await userEvent.clear(input);
    await userEvent.type(input, '4{Enter}');

    expect(props.onPageChange).toHaveBeenCalledWith(4);
  });

  it('un número fuera de rango no navega y el campo vuelve a la hoja actual', async () => {
    const { props } = renderToolbar();
    const input = screen.getByRole('textbox', { name: /página actual/i });

    await userEvent.clear(input);
    await userEvent.type(input, '9{Enter}');

    expect(props.onPageChange).not.toHaveBeenCalled();
    expect(input).toHaveValue('2');
  });

  it('Escape descarta lo escrito', async () => {
    const { props } = renderToolbar();
    const input = screen.getByRole('textbox', { name: /página actual/i });

    await userEvent.clear(input);
    await userEvent.type(input, '4{Escape}');
    await userEvent.tab();

    expect(props.onPageChange).not.toHaveBeenCalled();
    expect(input).toHaveValue('2');
  });

  it('acercar, alejar y ajustar al ancho llaman a su acción', async () => {
    const { props } = renderToolbar({ isFitWidth: false });

    await userEvent.click(screen.getByRole('button', { name: /^acercar$/i }));
    await userEvent.click(screen.getByRole('button', { name: /^alejar$/i }));
    await userEvent.click(
      screen.getByRole('button', { name: /ajustar al ancho/i }),
    );

    expect(props.onZoomIn).toHaveBeenCalledTimes(1);
    expect(props.onZoomOut).toHaveBeenCalledTimes(1);
    expect(props.onFitWidth).toHaveBeenCalledTimes(1);
  });

  it('deshabilita el zoom en sus extremos y "ajustar al ancho" si ya está ajustado', () => {
    renderToolbar({ canZoomIn: false, canZoomOut: false, isFitWidth: true });

    expect(screen.getByRole('button', { name: /^acercar$/i })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(screen.getByRole('button', { name: /^alejar$/i })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(
      screen.getByRole('button', { name: /ajustar al ancho/i }),
    ).toHaveAttribute('aria-disabled', 'true');
  });

  it('mientras el documento carga, todos los controles quedan deshabilitados', () => {
    renderToolbar({ pageCount: null, isFitWidth: false });

    for (const button of screen.getAllByRole('button')) {
      expect(button).toHaveAttribute('aria-disabled', 'true');
    }
    expect(
      screen.getByRole('textbox', { name: /página actual/i }),
    ).toBeDisabled();
  });
});

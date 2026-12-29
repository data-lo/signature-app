import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Download, Plus } from 'lucide-react';

import { Button, ButtonLink, buttonVariants } from './button';

describe('Botones de acción', () => {
  it.each([
    'primary', 'soft', 'secondary', 'ghost', 'danger-ghost', 'danger',
  ] as const)('comparte radio, foco y estados en %s', (variant) => {
    const classes = buttonVariants({ variant }).split(' ');
    expect(classes).toEqual(expect.arrayContaining([
      'h-10', 'text-[13.5px]', 'font-button', 'rounded-md', 'cursor-pointer',
      'focus-visible:ring-2', 'focus-visible:ring-offset-1', '[&_svg]:size-4',
      'disabled:opacity-45', 'disabled:pointer-events-none', 'active:scale-[0.99]',
      variant.includes('ghost') ? 'font-medium' : 'font-semibold',
    ]));
    expect(classes.some((value) => value.includes('hover:'))).toBe(true);
  });

  it.each([
    ['sm', '8', '12.5', '3.5'],
    ['md', '10', '13.5', '4'],
    ['lg', '11', '14', '4'],
  ] as const)('conserva el radio original para el tamaño %s', (size, height, font, icon) => {
    const classes = buttonVariants({ size, iconOnly: true, fullWidth: true }).split(' ');
    expect(classes).toEqual(expect.arrayContaining([
      `h-${height}`, `w-${height}`, `text-[${font}px]`, `[&_svg]:size-${icon}`, 'rounded-md', 'px-0',
    ]));
    expect(classes).not.toContain('w-full');
  });

  it('bloquea el envío y sustituye el icono y la etiqueta durante la carga', async () => {
    const user = userEvent.setup();
    const onClick = jest.fn();
    const { rerender } = render(<Button isLoading={false} loadingText="Guardando" leftIcon={<Plus />} onClick={onClick}>Guardar</Button>);
    expect(screen.getByText('Guardando')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('Guardando')).toHaveClass('invisible');
    rerender(<Button isLoading loadingText="Guardando" leftIcon={<Plus />} onClick={onClick}>Guardar</Button>);
    const button = screen.getByRole('button', { name: 'Guardando' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByText('Guardar')).toHaveAttribute('aria-hidden', 'true');
    expect(button.querySelector('svg.animate-spin')).toBeVisible();
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('da a los enlaces y botones el mismo estilo sin modificar su función', () => {
    render(
      <>
        <Button><Plus aria-hidden />Solicitar firma</Button>
        <ButtonLink href="/dashboard/plans">Ver planes</ButtonLink>
      </>,
    );
    const button = screen.getByRole('button', { name: 'Solicitar firma' });
    const link = screen.getByRole('link', { name: 'Ver planes' });
    expect(button.className).toBe(link.className);
    expect(link).toHaveAttribute('href', '/dashboard/plans');
  });

  it('permite activar un icono con teclado y omite los controles deshabilitados', async () => {
    const user = userEvent.setup();
    const onAction = jest.fn();
    render(
      <>
        <Button disabled onClick={onAction}>Guardar</Button>
        <Button iconOnly size="sm" aria-label="Descargar" onClick={onAction}>
          <Download aria-hidden />
        </Button>
      </>,
    );
    const download = screen.getByRole('button', { name: 'Descargar' });
    expect(download).toHaveClass('w-8', 'h-8');
    expect(download).toHaveAttribute('title', 'Descargar');
    expect(download).toHaveAttribute('data-variant', 'ghost');
    await user.tab();
    expect(download).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});

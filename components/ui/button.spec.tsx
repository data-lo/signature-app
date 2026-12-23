import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Download, Plus } from 'lucide-react';

import { Button, ButtonLink, buttonVariants } from './button';

describe('Botones de acción', () => {
  it.each([
    'default',
    'secondary',
    'outline',
    'ghost',
    'destructive',
    'destructive-outline',
    'destructive-ghost',
    'segment',
    'whatsapp',
  ] as const)('mantiene la misma altura, tipografía e icono en %s', (variant) => {
    const classes = buttonVariants({ variant }).split(' ');
    expect(classes).toEqual(expect.arrayContaining([
      'min-h-11', 'text-sm', 'font-semibold', 'rounded-md', 'cursor-pointer',
      'focus-visible:ring-2', '[&>svg]:size-4',
    ]));
    expect(classes.some((value) => value.includes('hover:'))).toBe(true);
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
        <Button size="icon" variant="ghost" aria-label="Descargar" onClick={onAction}>
          <Download aria-hidden />
        </Button>
      </>,
    );
    const download = screen.getByRole('button', { name: 'Descargar' });
    expect(download).toHaveClass('size-11');
    await user.tab();
    expect(download).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});

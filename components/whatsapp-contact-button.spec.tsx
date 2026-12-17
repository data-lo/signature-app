import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { SUPPORT_WHATSAPP_CONTACT } from '@/app/_config/support-contact.config';

import { WhatsAppContactButton } from './whatsapp-contact-button';

const props = {
  phoneNumber: '5215512345678',
  message: 'Hola, quiero información',
  baseUrl: 'https://wa.me/',
  label: 'Escríbenos',
  ariaLabel: 'Escríbenos por WhatsApp',
};

describe('WhatsAppContactButton', () => {
  it('enlaza al número y al mensaje que recibe, con el mensaje codificado', () => {
    render(<WhatsAppContactButton {...props} />);

    expect(
      screen.getByRole('link', { name: 'Escríbenos por WhatsApp' }),
    ).toHaveAttribute(
      'href',
      'https://wa.me/5215512345678?text=Hola%2C%20quiero%20informaci%C3%B3n',
    );
  });

  it('abre en una pestaña nueva sin dar acceso a la ventana de origen', () => {
    render(<WhatsAppContactButton {...props} />);

    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('muestra el texto visible y su nombre accesible lo contiene', () => {
    render(<WhatsAppContactButton {...props} />);

    const link = screen.getByRole('link');
    expect(link).toHaveTextContent('Escríbenos');
    expect(link.getAttribute('aria-label')).toContain(props.label);
  });

  it('se alcanza con el teclado', async () => {
    const user = userEvent.setup();
    render(<WhatsAppContactButton {...props} />);

    await user.tab();

    expect(screen.getByRole('link')).toHaveFocus();
  });

  it('queda fijo abajo a la derecha, por debajo de los diálogos (z-50)', () => {
    render(<WhatsAppContactButton {...props} />);

    expect(screen.getByRole('link')).toHaveClass('fixed', 'right-4', 'z-40');
  });

  it('el ícono es decorativo', () => {
    const { container } = render(<WhatsAppContactButton {...props} />);

    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('con un número mal formado no pinta nada', () => {
    const { container } = render(
      <WhatsAppContactButton {...props} phoneNumber="+52 55 1234 5678" />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('con la configuración de la aplicación abre el chat de soporte', () => {
    render(<WhatsAppContactButton {...SUPPORT_WHATSAPP_CONTACT} />);

    expect(
      screen.getByRole('link', {
        name: '¿Necesitas ayuda? Contáctanos por WhatsApp',
      }),
    ).toHaveAttribute(
      'href',
      'https://wa.me/526141034836?text=Hola%2C%20necesito%20ayuda%20en%20firmalo',
    );
  });
});

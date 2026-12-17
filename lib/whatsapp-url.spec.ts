import { buildWhatsAppUrl } from './whatsapp-url';

describe('buildWhatsAppUrl', () => {
  it('arma el enlace con el número y el mensaje codificado', () => {
    expect(
      buildWhatsAppUrl(
        'https://wa.me/',
        '526141034836',
        'Hola, quiero información sobre Firmalo',
      ),
    ).toBe(
      'https://wa.me/526141034836?text=Hola%2C%20quiero%20informaci%C3%B3n%20sobre%20Firmalo',
    );
  });

  it('codifica los caracteres reservados de la URL para que no corten el mensaje', () => {
    expect(
      buildWhatsAppUrl('https://wa.me/', '526141034836', '¿Ayuda? Sí & gracias #1'),
    ).toBe(
      'https://wa.me/526141034836?text=%C2%BFAyuda%3F%20S%C3%AD%20%26%20gracias%20%231',
    );
  });

  it('acepta la URL base sin barra final', () => {
    expect(buildWhatsAppUrl('https://wa.me', '526141034836', 'Hola')).toBe(
      'https://wa.me/526141034836?text=Hola',
    );
  });

  it('sin mensaje, el enlace va sin el parámetro text', () => {
    expect(buildWhatsAppUrl('https://wa.me/', '526141034836', '   ')).toBe(
      'https://wa.me/526141034836',
    );
  });

  it.each(['+526141034836', '52 614 103 4836', '52-614-103-4836', '', '1234567'])(
    'rechaza el número mal formado %p',
    (phoneNumber) => {
      expect(buildWhatsAppUrl('https://wa.me/', phoneNumber, 'Hola')).toBeNull();
    },
  );
});

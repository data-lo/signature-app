import { formatToastMessage } from './format-toast-message';

describe('formatToastMessage', () => {
  it('agrega signos de exclamación a los avisos en español sin duplicarlos', () => {
    expect(formatToastMessage('Se ha copiado el enlace.', 'es')).toBe('¡Se ha copiado el enlace!');
    expect(formatToastMessage('¡Se ha copiado el enlace!', 'es')).toBe('¡Se ha copiado el enlace!');
  });

  it('mantiene los errores como errores y actualiza el tiempo verbal', () => {
    expect(formatToastMessage('No se pudo guardar. Intenta de nuevo.', 'es')).toBe('¡No se ha podido guardar. Intenta de nuevo!');
    expect(formatToastMessage('Ocurrió un error al guardar.', 'es')).toBe('¡Ha ocurrido un error al guardar!');
  });

  it('no cambia mensajes en otros idiomas', () => {
    expect(formatToastMessage('The link has been copied.', 'en')).toBe('The link has been copied.');
  });
});

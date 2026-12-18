/** @jest-environment node */
import { renderToStaticMarkup } from 'react-dom/server';
import RootLayout from './layout';

jest.mock('next-intl/server', () => ({
  getLocale: async () => 'en',
  getMessages: async () => ({}),
}));

jest.mock('./providers', () => {
  const { useLocale } = jest.requireActual('next-intl');

  function Providers({ children }: { children: React.ReactNode }) {
    return <main lang={useLocale()}>{children}</main>;
  }

  return { Providers };
});

it('renderiza la página una sola vez dentro del contexto de idioma', async () => {
  // El render de Testing Library agrega su propio proveedor y ocultaría el fallo de SSR.
  const layout = await RootLayout({ children: 'Login' });
  const html = renderToStaticMarkup(layout);

  expect(html.match(/<main lang="en">Login<\/main>/g)).toHaveLength(1);
});

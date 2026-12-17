import '@testing-library/jest-dom';

/**
 * `next/cache` no se puede cargar en jsdom: arrastra los internos del servidor de Next y revienta
 * al importarse. Llega hasta aquí por las Server Actions, que en producción son un stub de RPC en
 * el cliente pero en jest se resuelven como módulos normales — así que cualquier componente que
 * importe un hook que importe una Server Action tumbaría su suite entera, sin que la prueba tenga
 * nada que ver con la revalidación.
 *
 * Se dobla globalmente, junto al resto de los huecos de jsdom, en vez de repetirlo en cada
 * archivo: quien necesite comprobar que se revalidó algo lo espía sobre este doble.
 */
jest.mock('next/cache', () => ({
  revalidatePath: jest.fn(),
  revalidateTag: jest.fn(),
  unstable_cache: (fn: unknown) => fn,
}));

// jsdom no implementa ResizeObserver; los popups de @base-ui/react (Select,
// Popover, dropdown-menu) lo usan para calcular su posición y sin este stub
// se quedan montados con `hidden`/`data-closed` aunque se hayan "abierto".
global.ResizeObserver =
  global.ResizeObserver ??
  class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };

// jsdom tampoco implementa PointerEvent (ni los métodos de captura de
// puntero en Element) — @base-ui/react abre sus popups escuchando
// pointerdown/pointerup, así que sin esto los triggers de Select/Popover
// nunca cambian a data-open en los tests, aunque userEvent.click() "funcione".
if (typeof window !== 'undefined' && !window.PointerEvent) {
  class PointerEventPolyfill extends MouseEvent {
    pointerId: number;
    pointerType: string;
    isPrimary: boolean;

    constructor(type: string, params: PointerEventInit = {}) {
      super(type, params);
      this.pointerId = params.pointerId ?? 0;
      this.pointerType = params.pointerType ?? 'mouse';
      this.isPrimary = params.isPrimary ?? true;
    }
  }

  window.PointerEvent = PointerEventPolyfill as unknown as typeof PointerEvent;
}

if (typeof Element !== 'undefined') {
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.setPointerCapture ??= () => {};
  Element.prototype.releasePointerCapture ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
}

// jsdom no implementa document.elementFromPoint — el InputOTP de shadcn/ui (paquete
// input-otp) lo usa internamente para detectar si un gestor de contraseñas del navegador
// (1Password/LastPass) le superpuso un ícono, y sin este stub el timer interno revienta.
if (typeof document !== 'undefined') {
  document.elementFromPoint ??= () => null;
}

/**
 * Los componentes traducen con `useTranslations`, que exige un `NextIntlClientProvider` arriba.
 * En vez de envolver a mano cada `render` de las ~200 suites, `render` y `renderHook` de Testing
 * Library se doblan aquí para montar siempre el provider en español —el idioma por omisión—, y
 * componerlo con el `wrapper` que la prueba ya pase (QueryClient, etc.). Así las aserciones por
 * texto siguen comprobando los mensajes reales de `messages/es`.
 *
 * Una prueba que quiera otro idioma envuelve su árbol con su propio `NextIntlClientProvider`: el
 * más interno gana.
 */
jest.mock('@testing-library/react', () => {
  const actual = jest.requireActual('@testing-library/react');
  const React = jest.requireActual('react');
  const { NextIntlClientProvider } = jest.requireActual('next-intl');
  const { MESSAGES } = jest.requireActual('@/i18n/messages');

  type WrapperProps = { children: React.ReactNode };
  type Options = { wrapper?: React.ComponentType<WrapperProps> } & Record<string, unknown>;

  const withIntl = (options: Options = {}) => {
    const Inner = options.wrapper;
    const Wrapper = ({ children }: WrapperProps) =>
      React.createElement(
        NextIntlClientProvider,
        { locale: 'es', messages: MESSAGES.es, timeZone: 'America/Mexico_City' },
        Inner ? React.createElement(Inner, null, children) : children,
      );
    return { ...options, wrapper: Wrapper };
  };

  return {
    ...actual,
    render: (ui: React.ReactElement, options?: Options) =>
      actual.render(ui, withIntl(options)),
    renderHook: (callback: (props: unknown) => unknown, options?: Options) =>
      actual.renderHook(callback, withIntl(options)),
  };
});

/**
 * El código fuera de React (callbacks de React Query, `getErrorMessage`) traduce con el traductor
 * global que en la aplicación registra `TranslatorBridge`. En las pruebas no hay puente montado,
 * así que se registra aquí el traductor en español.
 */
{
  const { createTranslator } = jest.requireActual('next-intl');
  const { MESSAGES } = jest.requireActual('@/i18n/messages');
  const { setGlobalTranslator } = jest.requireActual('@/lib/i18n/global-translator');
  setGlobalTranslator(createTranslator({ locale: 'es', messages: MESSAGES.es }), 'es');
}

/**
 * Los componentes de servidor y las acciones de servidor traducen con `getTranslations` de
 * `next-intl/server`, que fuera de Next lanza ("not supported in Client Components"). En las
 * pruebas se resuelve contra los mensajes en español, igual que el resto.
 */
jest.mock('next-intl/server', () => {
  const { createTranslator } = jest.requireActual('next-intl');
  const { MESSAGES } = jest.requireActual('@/i18n/messages');
  const translatorFor = (namespace?: string | { namespace?: string }) =>
    createTranslator({
      locale: 'es',
      messages: MESSAGES.es,
      namespace: typeof namespace === 'string' ? namespace : namespace?.namespace,
    });
  return {
    getTranslations: async (namespace?: string | { namespace?: string }) =>
      translatorFor(namespace),
    getLocale: async () => 'es',
  };
});

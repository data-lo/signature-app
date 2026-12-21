import { useEffect } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PdfDocumentViewer from './PdfDocumentViewer';

jest.mock('@/lib/pdf-worker', () => ({}));
jest.mock('react-pdf/dist/Page/AnnotationLayer.css', () => ({}));
jest.mock('react-pdf/dist/Page/TextLayer.css', () => ({}));

/** Número de hojas que entrega el `<Document>` falso en la prueba en curso. */
let mockPageCount = 3;
jest.mock('react-pdf', () => ({
  Document: ({
    children,
    onLoadSuccess,
  }: {
    children: React.ReactNode;
    onLoadSuccess: (pdf: unknown) => void;
  }) => {
    useEffect(() => {
      onLoadSuccess({
        numPages: mockPageCount,
        getPage: async () => ({
          getViewport: () => ({ width: 612, height: 792 }),
        }),
      });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return <div>{children}</div>;
  },
  Page: ({ pageNumber, width }: { pageNumber: number; width: number }) => (
    <div>
      Página dibujada {pageNumber} a {width}px
    </div>
  ),
}));

/** jsdom no maqueta: las alturas y posiciones de las hojas se fijan a mano. */
const PAGE_HEIGHT = 400;
const PAGE_GAP = 16;
const VIEWPORT_HEIGHT = 300;

function mockLayout(scrollRegion: HTMLElement) {
  Object.defineProperty(scrollRegion, 'clientHeight', {
    configurable: true,
    value: VIEWPORT_HEIGHT,
  });
  Object.defineProperty(scrollRegion, 'scrollHeight', {
    configurable: true,
    get: () => mockPageCount * (PAGE_HEIGHT + PAGE_GAP),
  });
  scrollRegion.getBoundingClientRect = () => ({ top: 0 }) as DOMRect;

  for (const page of scrollRegion.querySelectorAll<HTMLElement>(
    '[data-viewer-page]',
  )) {
    const index = Number(page.getAttribute('data-viewer-page')) - 1;
    Object.defineProperty(page, 'offsetHeight', {
      configurable: true,
      value: PAGE_HEIGHT,
    });
    page.getBoundingClientRect = () => {
      const top =
        24 + index * (PAGE_HEIGHT + PAGE_GAP) - scrollRegion.scrollTop;
      return { top, bottom: top + PAGE_HEIGHT } as DOMRect;
    };
  }
}

async function flushFrames() {
  await act(async () => {
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
  });
}

async function renderViewer(file = 'https://minio/doc.pdf') {
  render(<PdfDocumentViewer file={file} />);
  await screen.findByText(/página dibujada 1/i);
  const scrollRegion = screen.getByRole('region', { name: /documento/i });
  mockLayout(scrollRegion);
  await flushFrames();
  return scrollRegion;
}

describe('PdfDocumentViewer', () => {
  beforeEach(() => {
    mockPageCount = 3;
  });

  it('muestra el total de hojas en la barra una vez cargado', async () => {
    await renderViewer();

    expect(screen.getByText('de 3')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /página actual/i })).toHaveValue(
      '1',
    );
  });

  it('al hacer scroll actualiza la hoja actual', async () => {
    const scrollRegion = await renderViewer();

    scrollRegion.scrollTop = 450;
    fireEvent.scroll(scrollRegion);
    await flushFrames();

    expect(screen.getByRole('textbox', { name: /página actual/i })).toHaveValue(
      '2',
    );
  });

  it('"Página siguiente" lleva el scroll al inicio de la hoja siguiente', async () => {
    const scrollRegion = await renderViewer();

    await userEvent.click(
      screen.getByRole('button', { name: /página siguiente/i }),
    );

    // Hoja 2 empieza en 24 + 416 = 440; queda el margen superior del visor (24 px).
    expect(scrollRegion.scrollTop).toBe(416);
    expect(screen.getByRole('textbox', { name: /página actual/i })).toHaveValue(
      '2',
    );
  });

  it('el zoom cambia el ancho de render y "ajustar al ancho" lo restablece', async () => {
    await renderViewer();
    // jsdom informa ancho 0: el visor conserva su ancho inicial hasta poder medirse.
    expect(screen.getByText('Página dibujada 1 a 520px')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /^acercar$/i }));

    expect(screen.getByText('125%')).toBeInTheDocument();
    expect(screen.getByText('Página dibujada 1 a 650px')).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole('button', { name: /ajustar al ancho/i }),
    );

    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(screen.getByText('Página dibujada 1 a 520px')).toBeInTheDocument();
  });

  it('con una sola hoja, anterior y siguiente quedan deshabilitados', async () => {
    mockPageCount = 1;
    await renderViewer();

    expect(screen.getByText('de 1')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /página anterior/i }),
    ).toHaveAttribute('aria-disabled', 'true');
    expect(
      screen.getByRole('button', { name: /página siguiente/i }),
    ).toHaveAttribute('aria-disabled', 'true');
  });
});

import {
  computeFitWidth,
  pickCurrentPage,
  stepZoom,
  ZOOM_STEPS,
} from './use-pdf-viewer-controls';

describe('computeFitWidth', () => {
  it('llena el panel descontando el margen horizontal', () => {
    expect(computeFitWidth(568)).toBe(520);
  });

  it('no baja de un ancho legible en pantallas angostas (el panel hace scroll horizontal)', () => {
    expect(computeFitWidth(357)).toBe(309);
    expect(computeFitWidth(200)).toBe(240);
  });

  it('no crece sin límite en monitores anchos', () => {
    expect(computeFitWidth(2000)).toBe(900);
  });
});

describe('stepZoom', () => {
  it('acerca y aleja al nivel vecino', () => {
    expect(stepZoom(1, 1)).toBe(1.25);
    expect(stepZoom(1, -1)).toBe(0.75);
  });

  it('se queda en el extremo', () => {
    expect(stepZoom(ZOOM_STEPS[0], -1)).toBe(ZOOM_STEPS[0]);
    expect(stepZoom(ZOOM_STEPS[ZOOM_STEPS.length - 1], 1)).toBe(
      ZOOM_STEPS[ZOOM_STEPS.length - 1],
    );
  });
});

describe('pickCurrentPage', () => {
  const pages = [
    { pageNumber: 1, top: -700, bottom: -20 },
    { pageNumber: 2, top: -4, bottom: 676 },
    { pageNumber: 3, top: 692, bottom: 1372 },
  ];

  it('elige la hoja que cruza la línea de lectura', () => {
    expect(pickCurrentPage(pages, 600, false)).toBe(2);
  });

  it('al inicio del documento es la primera', () => {
    expect(
      pickCurrentPage(
        [
          { pageNumber: 1, top: 24, bottom: 704 },
          { pageNumber: 2, top: 720, bottom: 1400 },
        ],
        600,
        false,
      ),
    ).toBe(1);
  });

  it('al final del scroll gana la última aunque no llegue a la línea de lectura', () => {
    expect(pickCurrentPage(pages, 600, true)).toBe(3);
  });

  it('sin hojas no hay hoja actual', () => {
    expect(pickCurrentPage([], 600, false)).toBeNull();
  });
});

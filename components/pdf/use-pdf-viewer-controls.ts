'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';

/** Margen horizontal del contenido del visor (`px-6` a cada lado). */
export const VIEWER_HORIZONTAL_PADDING = 48;
/** Margen superior del contenido del visor (`py-6`): al saltar a una página queda ese aire. */
const VIEWER_TOP_PADDING = 24;
/**
 * Por debajo de este ancho la hoja ya no se ajusta y el panel hace scroll horizontal. Antes era
 * 320 px: en un teléfono de 375 px el panel mide ~357 y "ajustar al ancho" desbordaba.
 */
const MIN_FIT_WIDTH = 240;
const MAX_FIT_WIDTH = 900;
const INITIAL_FIT_WIDTH = 520;

/**
 * Niveles de zoom, relativos al ancho ajustado al panel (1 = "ajustar al ancho"). Se limita a 250 %
 * porque cada hoja visible es un canvas del tamaño de render: más allá la memoria crece mucho más
 * que lo que gana la lectura.
 */
export const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5] as const;
export const FIT_WIDTH_ZOOM = 1;

/** Atributo que `LazyPdfPage` pone en el contenedor de cada hoja para localizarla en el visor. */
export const VIEWER_PAGE_ATTRIBUTE = 'data-viewer-page';

/** Posición vertical de una hoja respecto al área visible del visor, en píxeles. */
export interface ViewerPageBounds {
  pageNumber: number;
  top: number;
  bottom: number;
}

export interface PdfViewerControls {
  /** Ancho de render de cada hoja: ancho ajustado al panel × zoom. */
  pageWidth: number;
  zoom: number;
  canZoomIn: boolean;
  canZoomOut: boolean;
  /** El zoom coincide con "ajustar al ancho". */
  isFitWidth: boolean;
  zoomIn: () => void;
  zoomOut: () => void;
  fitWidth: () => void;
  /** Hoja que se está leyendo (desde 1). */
  currentPage: number;
  /** Lleva el scroll al inicio de una hoja; ignora números fuera de rango. */
  goToPage: (pageNumber: number) => void;
}

interface ScrollAnchor {
  pageNumber: number;
  /** Fracción de la hoja que quedaba por encima del borde superior del visor. */
  offsetRatio: number;
  /** Fracción del ancho total que ocupaba el centro horizontal del visor. */
  horizontalCenterRatio: number;
}

/**
 * Ancho de hoja que llena el panel sin desbordarlo, acotado para que no quede ilegible en móvil
 * ni gigantesco en monitores anchos.
 *
 * @param containerWidth - Ancho interior del contenedor con scroll, en píxeles.
 * @returns El ancho de render de la hoja con zoom 100 %.
 *
 * @example
 * ```ts
 * computeFitWidth(568); // 520
 * computeFitWidth(357); // 309 (teléfono de 375 px)
 * computeFitWidth(200); // 240 (mínimo legible: el panel hace scroll horizontal)
 * ```
 */
export function computeFitWidth(containerWidth: number): number {
  return Math.min(
    MAX_FIT_WIDTH,
    Math.max(MIN_FIT_WIDTH, containerWidth - VIEWER_HORIZONTAL_PADDING),
  );
}

/**
 * Siguiente nivel de zoom en la dirección pedida, o el mismo si ya está en el extremo.
 *
 * @param zoom - Zoom actual.
 * @param direction - `1` para acercar, `-1` para alejar.
 * @returns El nivel de `ZOOM_STEPS` más cercano en esa dirección.
 *
 * @example
 * ```ts
 * stepZoom(1, 1); // 1.25
 * stepZoom(0.5, -1); // 0.5
 * ```
 */
export function stepZoom(zoom: number, direction: 1 | -1): number {
  if (direction === 1) {
    return ZOOM_STEPS.find((step) => step > zoom + 1e-6) ?? zoom;
  }
  return [...ZOOM_STEPS].reverse().find((step) => step < zoom - 1e-6) ?? zoom;
}

/**
 * Hoja que se está leyendo: la que cruza una línea de lectura a un tercio del alto visible. Al
 * llegar al final del scroll gana la última, aunque sea corta y nunca alcance esa línea.
 *
 * @param pages - Hojas con su posición respecto al borde superior del área visible.
 * @param viewportHeight - Alto visible del visor.
 * @param isAtEnd - El scroll llegó al fondo.
 * @returns El número de la hoja actual, o `null` si no hay hojas.
 *
 * @example
 * ```ts
 * pickCurrentPage([{ pageNumber: 1, top: -700, bottom: -20 },
 *   { pageNumber: 2, top: -4, bottom: 676 }], 600, false); // 2
 * ```
 */
export function pickCurrentPage(
  pages: ViewerPageBounds[],
  viewportHeight: number,
  isAtEnd: boolean,
): number | null {
  if (pages.length === 0) return null;
  if (isAtEnd) return pages[pages.length - 1].pageNumber;

  const readingLine = viewportHeight / 3;
  let current = pages[0].pageNumber;
  for (const page of pages) {
    if (page.top <= readingLine) current = page.pageNumber;
    else break;
  }
  return current;
}

function findPageElement(
  container: HTMLElement,
  pageNumber: number,
): HTMLElement | null {
  return container.querySelector<HTMLElement>(
    `[${VIEWER_PAGE_ATTRIBUTE}="${pageNumber}"]`,
  );
}

/** Distancia del borde superior de un elemento al borde superior del contenido con scroll. */
function offsetInScroll(container: HTMLElement, element: HTMLElement): number {
  return (
    element.getBoundingClientRect().top -
    container.getBoundingClientRect().top +
    container.scrollTop
  );
}

function readPageBounds(container: HTMLElement): ViewerPageBounds[] {
  const containerTop = container.getBoundingClientRect().top;
  return Array.from(
    container.querySelectorAll<HTMLElement>(`[${VIEWER_PAGE_ATTRIBUTE}]`),
  ).map((element) => {
    const rect = element.getBoundingClientRect();
    return {
      pageNumber: Number(element.getAttribute(VIEWER_PAGE_ATTRIBUTE)),
      top: rect.top - containerTop,
      bottom: rect.bottom - containerTop,
    };
  });
}

/**
 * Estado y acciones de la barra de página y zoom de un visor de PDF: ancho de render ajustado al
 * panel (con `ResizeObserver`), zoom por niveles, hoja actual según el scroll y salto a una hoja.
 *
 * Al cambiar el ancho de las hojas (zoom o panel redimensionado) conserva el punto de lectura: la
 * misma hoja y la misma fracción de ella siguen arriba, y el mismo centro horizontal. Las marcas de
 * firma no necesitan nada: se dibujan en porcentajes de la hoja y escalan con ella.
 *
 * @param scrollRef - Contenedor con scroll del visor; sus hojas llevan `VIEWER_PAGE_ATTRIBUTE`.
 * @param pageCount - Número de hojas, o `null` mientras el documento no termina de cargar.
 * @returns El ancho de render, el zoom, la hoja actual y sus acciones.
 *
 * @example
 * ```tsx
 * const controls = usePdfViewerControls(scrollRef, pageSizes?.length ?? null);
 * <LazyPdfPage width={controls.pageWidth} … />
 * ```
 */
export function usePdfViewerControls(
  scrollRef: RefObject<HTMLElement | null>,
  pageCount: number | null,
): PdfViewerControls {
  const [fitWidth, setFitWidth] = useState(INITIAL_FIT_WIDTH);
  const [zoom, setZoom] = useState<number>(FIT_WIDTH_ZOOM);
  const [currentPage, setCurrentPage] = useState(1);
  const anchorRef = useRef<ScrollAnchor | null>(null);
  const currentPageRef = useRef(1);
  currentPageRef.current = currentPage;
  // Copias para leer el valor vigente desde el `ResizeObserver` y las acciones sin poner efectos
  // secundarios dentro de los actualizadores de estado.
  const fitWidthRef = useRef(INITIAL_FIT_WIDTH);
  const zoomRef = useRef<number>(FIT_WIDTH_ZOOM);

  const pageWidth = Math.round(fitWidth * zoom);

  /** Guarda el punto de lectura antes de cambiar el ancho de las hojas. */
  const captureAnchor = useCallback(() => {
    const container = scrollRef.current;
    if (!container) return;
    const element = findPageElement(container, currentPageRef.current);
    if (!element || element.offsetHeight === 0) return;
    anchorRef.current = {
      pageNumber: currentPageRef.current,
      offsetRatio:
        (container.scrollTop - offsetInScroll(container, element)) /
        element.offsetHeight,
      horizontalCenterRatio:
        container.scrollWidth > 0
          ? (container.scrollLeft + container.clientWidth / 2) /
            container.scrollWidth
          : 0.5,
    };
  }, [scrollRef]);

  // El panel reserva espacio para la barra de desplazamiento. El umbral de 2 px descarta
  // variaciones pequeñas y conservamos el ancho cuando el visor está oculto.
  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;

    let frame = 0;
    const updateWidth = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const width = container.clientWidth;
        if (width === 0) return;
        const next = computeFitWidth(width);
        if (Math.abs(fitWidthRef.current - next) < 2) return;
        captureAnchor();
        fitWidthRef.current = next;
        setFitWidth(next);
      });
    };

    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(container);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [scrollRef, captureAnchor]);

  // Restaura el punto de lectura una vez que las hojas ya tienen el ancho nuevo, antes de pintar.
  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    const container = scrollRef.current;
    anchorRef.current = null;
    if (!anchor || !container) return;
    const element = findPageElement(container, anchor.pageNumber);
    if (!element) return;
    container.scrollTop =
      offsetInScroll(container, element) +
      anchor.offsetRatio * element.offsetHeight;
    container.scrollLeft =
      anchor.horizontalCenterRatio * container.scrollWidth -
      container.clientWidth / 2;
  }, [pageWidth, scrollRef]);

  // Hoja actual según el scroll (agrupado por frame).
  useEffect(() => {
    const container = scrollRef.current;
    if (!container || pageCount === null) return;

    let frame = 0;
    const updateCurrentPage = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const isAtEnd =
          container.scrollTop > 0 &&
          container.scrollTop + container.clientHeight >=
            container.scrollHeight - 2;
        const next = pickCurrentPage(
          readPageBounds(container),
          container.clientHeight,
          isAtEnd,
        );
        if (next !== null) setCurrentPage(next);
      });
    };

    updateCurrentPage();
    container.addEventListener('scroll', updateCurrentPage, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      container.removeEventListener('scroll', updateCurrentPage);
    };
  }, [scrollRef, pageCount]);

  // Documento nuevo o reintento: vuelve a la primera hoja.
  useEffect(() => {
    if (pageCount === null) setCurrentPage(1);
  }, [pageCount]);

  const changeZoom = useCallback(
    (next: number) => {
      if (zoomRef.current === next) return;
      captureAnchor();
      zoomRef.current = next;
      setZoom(next);
    },
    [captureAnchor],
  );

  const goToPage = useCallback(
    (pageNumber: number) => {
      const container = scrollRef.current;
      if (
        !container ||
        pageCount === null ||
        !Number.isInteger(pageNumber) ||
        pageNumber < 1 ||
        pageNumber > pageCount
      ) {
        return;
      }
      const element = findPageElement(container, pageNumber);
      if (!element) return;
      container.scrollTop = Math.max(
        0,
        offsetInScroll(container, element) - VIEWER_TOP_PADDING,
      );
      // El scroll también lo recalcula, pero la última hoja corta puede no llegar a la línea de
      // lectura: lo pedido es lo que el usuario debe ver en el indicador.
      setCurrentPage(pageNumber);
    },
    [scrollRef, pageCount],
  );

  return {
    pageWidth,
    zoom,
    canZoomIn: stepZoom(zoom, 1) !== zoom,
    canZoomOut: stepZoom(zoom, -1) !== zoom,
    isFitWidth: zoom === FIT_WIDTH_ZOOM,
    zoomIn: useCallback(
      () => changeZoom(stepZoom(zoomRef.current, 1)),
      [changeZoom],
    ),
    zoomOut: useCallback(
      () => changeZoom(stepZoom(zoomRef.current, -1)),
      [changeZoom],
    ),
    fitWidth: useCallback(() => changeZoom(FIT_WIDTH_ZOOM), [changeZoom]),
    currentPage,
    goToPage,
  };
}

/**
 * Matemática pura de posicionamiento de cuadros de firma (ver historia "Ubicación de firmas por
 * usuario") — sin React ni dnd-kit, para poder testear colisión/clamping con objetos planos.
 * Mismo algoritmo de overlap que su espejo en el backend
 * (`signature-server/src/document/utils/signature-collision.util.ts`), duplicado a propósito:
 * son dos repos/lenguajes distintos sin paquete compartido, y es lo bastante pequeño para no
 * justificar la complejidad de sincronizarlo entre ambos.
 */

/**
 * Tamaño físico horizontal de las nuevas firmas, en puntos PDF (proporción aproximada 3.44:1).
 * Los ratios se calculan por página para conservar la forma al cambiar de orientación o tamaño.
 */
const A4_PORTRAIT_PT = { width: 595.28, height: 841.89 } as const;

export const SIGNATURE_BOX_SIZE_PT = {
  width: 160,
  height: 46.5,
} as const;

/**
 * Fracción máxima de la página que puede ocupar el cuadro.
 *
 * Sólo entra en juego en hojas diminutas (un ticket, una etiqueta), donde el tamaño físico no
 * cabría. Sin el tope, `widthRatio` pasaría de 1 y el cuadro se saldría de la hoja.
 */
const MAX_BOX_RATIO = 0.9;

/** Tamaño en puntos de una página TAL COMO SE VE (con la rotación del PDF ya aplicada). */
export interface PageSizePt {
  width: number;
  height: number;
}

/**
 * Ratios del cuadro de firma para una página concreta, a partir de su tamaño real.
 * En páginas pequeñas reduce ambos lados por el mismo factor para mantener la proporción.
 * Si el PDF todavía no reporta las dimensiones, usa la referencia A4 vertical.
 */
export function signatureBoxRatios(page?: PageSizePt | null): {
  widthRatio: number;
  heightRatio: number;
} {
  const { width, height } = page ?? A4_PORTRAIT_PT;

  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return signatureBoxRatios(A4_PORTRAIT_PT);
  }

  const scale = Math.min(
    1,
    (width * MAX_BOX_RATIO) / SIGNATURE_BOX_SIZE_PT.width,
    (height * MAX_BOX_RATIO) / SIGNATURE_BOX_SIZE_PT.height,
  );
  return {
    widthRatio: (SIGNATURE_BOX_SIZE_PT.width * scale) / width,
    heightRatio: (SIGNATURE_BOX_SIZE_PT.height * scale) / height,
  };
}

/**
 * Ratios de la referencia A4 vertical. Es el valor por defecto de las funciones de abajo, que se
 * usa mientras el visor todavía no reportó el tamaño de la página.
 */
const DEFAULT_BOX_RATIOS = signatureBoxRatios(A4_PORTRAIT_PT);

export interface RectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Box {
  page: number;
  xRatio: number;
  yRatio: number;
  widthRatio: number;
  heightRatio: number;
}

export interface PlacedBox extends Box {
  id: string;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Clampa para que el cuadro (tamaño fijo) quede 100% dentro de la página — Escenario 3 de la historia. */
export function clampBoxPosition(
  xRatio: number,
  yRatio: number,
  widthRatio: number = DEFAULT_BOX_RATIOS.widthRatio,
  heightRatio: number = DEFAULT_BOX_RATIOS.heightRatio,
): { xRatio: number; yRatio: number } {
  return {
    xRatio: clamp(xRatio, 0, 1 - widthRatio),
    yRatio: clamp(yRatio, 0, 1 - heightRatio),
  };
}

/**
 * AABB (axis-aligned bounding box) overlap estricto — bordes que solo se tocan
 * (`a.xRatio + a.widthRatio === b.xRatio`) NO cuentan como colisión.
 */
export function boxesOverlap(a: Box, b: Box): boolean {
  return (
    a.xRatio < b.xRatio + b.widthRatio &&
    a.xRatio + a.widthRatio > b.xRatio &&
    a.yRatio < b.yRatio + b.heightRatio &&
    a.yRatio + a.heightRatio > b.yRatio
  );
}

/** Escenario 2 de la historia: colisión contra otras cajas de la MISMA página, excluyendo la propia (para mover). */
export function hasCollision(
  candidate: Box,
  othersOnSamePage: PlacedBox[],
  excludeId?: string,
): boolean {
  return othersOnSamePage
    .filter((box) => box.page === candidate.page && box.id !== excludeId)
    .some((box) => boxesOverlap(candidate, box));
}

/**
 * Centro del rect arrastrado (viewport) → ratio relativo al rect de la página (viewport) →
 * clampado. Usar el CENTRO (no la esquina superior-izquierda) hace que no importe si lo que se
 * arrastra es un chip pequeño o una caja del tamaño real: el centro del elemento arrastrado se
 * vuelve el centro de la caja resultante.
 */
export function computeDropRatio(
  activeRect: RectLike,
  containerRect: RectLike,
  widthRatio: number = DEFAULT_BOX_RATIOS.widthRatio,
  heightRatio: number = DEFAULT_BOX_RATIOS.heightRatio,
): { xRatio: number; yRatio: number } {
  const centerX = activeRect.left + activeRect.width / 2;
  const centerY = activeRect.top + activeRect.height / 2;
  const rawX =
    (centerX - containerRect.left) / containerRect.width - widthRatio / 2;
  const rawY =
    (centerY - containerRect.top) / containerRect.height - heightRatio / 2;
  return clampBoxPosition(rawX, rawY, widthRatio, heightRatio);
}

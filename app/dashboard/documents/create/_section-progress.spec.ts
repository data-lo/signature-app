import { translate } from '@/lib/i18n/global-translator';
import {
  buildCreateDocumentProgress,
  PENDING_LABEL as PENDING_LABEL_KEY,
  type CreateDocumentProgressParams,
} from './_section-progress';

const PENDING_LABEL = translate(PENDING_LABEL_KEY);

function params(
  overrides: Partial<CreateDocumentProgressParams> = {},
): CreateDocumentProgressParams {
  return {
    hasFile: false,
    isFileLoading: false,
    pageCount: null,
    signerCount: 0,
    witnessCount: 0,
    ...overrides,
  };
}

/** Solicitud con todo lo que el envío exige: documento, tipo de firma y un firmante. */
function completeParams(
  overrides: Partial<CreateDocumentProgressParams> = {},
): CreateDocumentProgressParams {
  return params({
    hasFile: true,
    fileName: 'contrato.pdf',
    pageCount: 3,
    signatureType: 'SIMPLE',
    signerCount: 1,
    ...overrides,
  });
}

describe('buildCreateDocumentProgress', () => {
  describe('cargar documento', () => {
    it('sin archivo no está completa y su encabezado contraído queda pendiente', () => {
      const progress = buildCreateDocumentProgress(params());

      expect(progress.upload.isComplete).toBe(false);
      expect(progress.upload.collapsedSummary).toBe(PENDING_LABEL);
    });

    it('un archivo a medio procesar todavía no cuenta como cargado', () => {
      const progress = buildCreateDocumentProgress(
        params({ hasFile: true, fileName: 'contrato.pdf', isFileLoading: true }),
      );

      expect(progress.upload.isComplete).toBe(false);
    });

    it('cargado, el encabezado contraído muestra nombre de archivo y páginas', () => {
      const progress = buildCreateDocumentProgress(
        params({ hasFile: true, fileName: 'contrato.pdf', pageCount: 3 }),
      );

      expect(progress.upload.isComplete).toBe(true);
      expect(progress.upload.collapsedSummary).toBe('contrato.pdf · 3 páginas');
    });

    it('mientras el visor no reporta las páginas, el encabezado muestra solo el nombre', () => {
      const progress = buildCreateDocumentProgress(
        params({ hasFile: true, fileName: 'contrato.pdf', pageCount: null }),
      );

      expect(progress.upload.collapsedSummary).toBe('contrato.pdf');
    });

    it('singulariza el conteo de una sola página', () => {
      const progress = buildCreateDocumentProgress(
        params({ hasFile: true, fileName: 'contrato.pdf', pageCount: 1 }),
      );

      expect(progress.upload.collapsedSummary).toBe('contrato.pdf · 1 página');
    });
  });

  describe('configurar firma', () => {
    it('sin tipo de firma no está completa', () => {
      const progress = buildCreateDocumentProgress(
        params({ signatureType: undefined }),
      );

      expect(progress.configuration.isComplete).toBe(false);
      expect(progress.configuration.collapsedSummary).toBe(PENDING_LABEL);
    });

    it('con tipo elegido, el encabezado contraído muestra su etiqueta legible', () => {
      const progress = buildCreateDocumentProgress(
        params({ signatureType: 'ADVANCED' }),
      );

      expect(progress.configuration.isComplete).toBe(true);
      expect(progress.configuration.collapsedSummary).toBe(
        'Firma Electrónica Avanzada (e.firma)',
      );
    });

    /**
     * Historia "Selección de aprobador al requerir aprobación en nuevo documento": marcar la
     * aprobación sin elegir aprobador deja la sección a medias, así que el botón "Firmar" no se
     * habilita — el usuario lo ve en la palomita de la sección y no al pulsar el botón.
     */
    it('con aprobación activa y sin aprobador, no está completa', () => {
      const progress = buildCreateDocumentProgress(
        completeParams({ requiresApproval: true, reviewerUserId: null }),
      );

      expect(progress.configuration.isComplete).toBe(false);
      expect(progress.isReadyToSubmit).toBe(false);
    });

    it('con aprobación activa y aprobador elegido, está completa', () => {
      const progress = buildCreateDocumentProgress(
        completeParams({ requiresApproval: true, reviewerUserId: 'user-1' }),
      );

      expect(progress.configuration.isComplete).toBe(true);
      expect(progress.isReadyToSubmit).toBe(true);
    });

    it('sin aprobación, el aprobador no se exige', () => {
      const progress = buildCreateDocumentProgress(
        completeParams({ requiresApproval: false, reviewerUserId: null }),
      );

      expect(progress.configuration.isComplete).toBe(true);
    });
  });

  describe('añadir participantes', () => {
    it('sin firmantes no está completa', () => {
      const progress = buildCreateDocumentProgress(
        params({ signerCount: 0, witnessCount: 2 }),
      );

      expect(progress.participants.isComplete).toBe(false);
    });

    it('el encabezado contraído siempre muestra cuántos firmantes y testigos hay', () => {
      const progress = buildCreateDocumentProgress(
        params({ signerCount: 1, witnessCount: 2 }),
      );

      expect(progress.participants.isComplete).toBe(true);
      expect(progress.participants.collapsedSummary).toBe(
        '1 firmante · 2 testigos',
      );
    });
  });

  describe('resumen fijo', () => {
    it('muestra "Pendiente" en cada dato que todavía no existe', () => {
      const progress = buildCreateDocumentProgress(params());

      expect(progress.summary).toEqual({
        documentName: PENDING_LABEL,
        pageCount: PENDING_LABEL,
        signatureType: PENDING_LABEL,
        signerCount: PENDING_LABEL,
        // Cero testigos es un dato conocido, no información faltante.
        witnessCount: '0 testigos',
      });
    });

    it('refleja el documento, la configuración y los participantes ya elegidos', () => {
      const progress = buildCreateDocumentProgress(
        completeParams({ signatureType: 'ADVANCED', signerCount: 2, witnessCount: 1 }),
      );

      expect(progress.summary).toEqual({
        documentName: 'contrato.pdf',
        pageCount: '3 páginas',
        signatureType: 'Firma Electrónica Avanzada (e.firma)',
        signerCount: '2 firmantes',
        witnessCount: '1 testigo',
      });
    });
  });

  describe('habilitación del envío', () => {
    it('exige las tres secciones completas', () => {
      expect(
        buildCreateDocumentProgress(completeParams()).isReadyToSubmit,
      ).toBe(true);
    });

    it.each([
      ['sin documento', { hasFile: false }],
      ['con el documento a medio procesar', { isFileLoading: true }],
      ['sin tipo de firma', { signatureType: undefined }],
      ['sin firmantes', { signerCount: 0 }],
    ])('no se habilita %s', (_caso, overrides) => {
      expect(
        buildCreateDocumentProgress(completeParams(overrides)).isReadyToSubmit,
      ).toBe(false);
    });
  });

  /** Historia "Hacer obligatorias las coordenadas de posición de firma". */
  describe('ubicación de firmas', () => {
    it('no deja enviar mientras algún firmante no tenga su firma ubicada', () => {
      const progress = buildCreateDocumentProgress(
        completeParams({ signersWithoutPosition: ['Juan Pérez'] }),
      );

      expect(progress.signaturePlacement.isComplete).toBe(false);
      expect(progress.isReadyToSubmit).toBe(false);
    });

    it('dice que es obligatorio y a quién le falta', () => {
      const progress = buildCreateDocumentProgress(
        completeParams({
          signerCount: 2,
          signersWithoutPosition: ['Juan Pérez', 'María Gómez'],
        }),
      );

      expect(progress.signaturePlacement.missingMessage).toBe(
        'Debes asignar un espacio de firma para cada participante antes de continuar. Pendiente: Juan Pérez, María Gómez.',
      );
    });

    it('no avisa nada mientras no hay PDF donde ubicarlas', () => {
      const progress = buildCreateDocumentProgress(
        completeParams({
          hasFile: false,
          signersWithoutPosition: ['Juan Pérez'],
        }),
      );

      expect(progress.signaturePlacement.missingMessage).toBeUndefined();
    });

    it('con todas las firmas ubicadas, se puede enviar', () => {
      const progress = buildCreateDocumentProgress(
        completeParams({ signersWithoutPosition: [] }),
      );

      expect(progress.signaturePlacement.isComplete).toBe(true);
      expect(progress.signaturePlacement.missingMessage).toBeUndefined();
      expect(progress.isReadyToSubmit).toBe(true);
    });
  });
});

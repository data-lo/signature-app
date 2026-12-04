import type { DocumentCreditOfferPayload } from '../_interfaces/document-credit-offer.interface';
import { normalizeDocumentCreditOffer } from './normalize-document-credit-offer';

const BASE: DocumentCreditOfferPayload = {
  catalogPriceId: 'precio-1',
  name: 'Paquete',
  amount: 3900,
  currency: 'mxn',
  stripePriceId: 'price_1',
};

describe('normalizeDocumentCreditOffer', () => {
  it.each([
    ['DOCUMENT', 'DOCUMENT'],
    ['BIOMETRIC', 'BIOMETRIC'],
    ['DOCUMENT_SIGNATURE', 'DOCUMENT'],
    ['BIOMETRIC_SIGNATURE', 'BIOMETRIC'],
  ])('traduce creditType %p a %p', (raw, expected) => {
    expect(
      normalizeDocumentCreditOffer({ ...BASE, creditType: raw, quantity: 1 })
        .creditType,
    ).toBe(expected);
  });

  it('sin creditType la oferta es de documentos', () => {
    expect(
      normalizeDocumentCreditOffer({ ...BASE, quantity: 1 }).creditType,
    ).toBe('DOCUMENT');
  });

  it('prefiere quantity y cae a documentsGranted del contrato anterior', () => {
    expect(
      normalizeDocumentCreditOffer({
        ...BASE,
        quantity: 5,
        documentsGranted: 9,
      }).quantity,
    ).toBe(5);
    expect(
      normalizeDocumentCreditOffer({ ...BASE, documentsGranted: 10 }).quantity,
    ).toBe(10);
  });

  it('no arrastra campos del contrato que la pantalla no usa', () => {
    expect(
      normalizeDocumentCreditOffer({
        ...BASE,
        creditType: 'BIOMETRIC',
        quantity: 5,
        documentsGranted: 5,
      }),
    ).toEqual({ ...BASE, creditType: 'BIOMETRIC', quantity: 5 });
  });
});

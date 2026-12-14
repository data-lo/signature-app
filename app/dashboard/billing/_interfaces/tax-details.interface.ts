/**
 * Tipo de contribuyente del receptor, con los valores que acepta la API. En pantalla se leen como
 * "Persona física" y "Persona moral" (ver `PERSON_TYPE_LABELS`).
 */
export type TaxPersonType = 'NATURAL_PERSON' | 'LEGAL_PERSON';

/** Los seis datos fiscales que se capturan, en `camelCase` como los recibe la API. */
export interface TaxDetailsPayload {
  personType: TaxPersonType;
  legalName: string;
  taxId: string;
  invoiceUsageCode: string;
  taxRegimeCode: string;
  taxPostalCode: string;
}

/** Los datos fiscales tal como los devuelve `GET/POST/PUT /billing/tax-details`. */
export interface TaxDetails extends TaxDetailsPayload {
  id: string;
  billingProfileId: string;
  createdAt: string;
  updatedAt: string;
}

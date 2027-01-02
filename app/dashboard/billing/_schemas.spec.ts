import {
  findTaxIdIssue,
  taxDetailsSchema,
  toTaxDetailsFormValues,
  toTaxDetailsPayload,
  type TaxDetailsFormValues,
} from './_schemas';
import { translate, type MessageKey } from '@/lib/i18n/global-translator';

const LEGAL_PERSON_VALUES: TaxDetailsFormValues = {
  personType: 'LEGAL_PERSON',
  legalName: 'ACME SA DE CV',
  taxId: 'ACM800101AB1',
  invoiceUsageCode: 'G03',
  taxRegimeCode: '601',
  taxPostalCode: '06600',
};

const NATURAL_PERSON_VALUES: TaxDetailsFormValues = {
  personType: 'NATURAL_PERSON',
  legalName: 'ANA LOPEZ PEREZ',
  taxId: 'LOPA800101AB1',
  invoiceUsageCode: 'D01',
  taxRegimeCode: '605',
  taxPostalCode: '44100',
};

/**
 * Corre el esquema y devuelve el primer mensaje de cada campo con error.
 *
 * @param values - Valores del formulario.
 * @returns Mapa campo → mensaje; vacío si los valores son válidos.
 * @throws Nunca lanza.
 * @example
 * issuesOf(LEGAL_PERSON_VALUES); // → {}
 */
function issuesOf(values: TaxDetailsFormValues): Record<string, string> {
  const result = taxDetailsSchema.safeParse(values);
  if (result.success) return {};
  const issues: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const field = String(issue.path[0]);
    issues[field] ??= /^billing\./.test(issue.message)
      ? translate(issue.message as MessageKey)
      : issue.message;
  }
  return issues;
}

describe('taxDetailsSchema', () => {
  it('acepta una persona moral y una física con datos compatibles', () => {
    expect(issuesOf(LEGAL_PERSON_VALUES)).toEqual({});
    expect(issuesOf(NATURAL_PERSON_VALUES)).toEqual({});
  });

  it('exige todos los campos', () => {
    const issues = issuesOf({
      personType: '',
      legalName: '   ',
      taxId: '',
      invoiceUsageCode: '',
      taxRegimeCode: '',
      taxPostalCode: '',
    });

    expect(issues).toEqual({
      personType: 'Elige el tipo de persona',
      legalName: 'La razón social o nombre legal es obligatorio',
      taxId: 'El RFC es obligatorio',
      invoiceUsageCode: 'Elige el uso de CFDI',
      taxRegimeCode: 'Elige el régimen fiscal',
      taxPostalCode: 'El código postal fiscal es obligatorio',
    });
  });

  it.each(['0660', '066000', '06a00', '06 60'])(
    'rechaza el código postal %p',
    (taxPostalCode) => {
      expect(issuesOf({ ...LEGAL_PERSON_VALUES, taxPostalCode })).toEqual({
        taxPostalCode: 'El código postal debe tener exactamente cinco dígitos',
      });
    },
  );

  it('rechaza un RFC de persona física cuando el tipo es persona moral', () => {
    expect(
      issuesOf({ ...LEGAL_PERSON_VALUES, taxId: 'LOPA800101AB1' }).taxId,
    ).toMatch(/persona moral tiene 12 caracteres/);
  });

  it('rechaza un RFC de persona moral cuando el tipo es persona física', () => {
    expect(
      issuesOf({ ...NATURAL_PERSON_VALUES, taxId: 'ACM800101AB1' }).taxId,
    ).toMatch(/persona física tiene 13 caracteres/);
  });

  it('valida el RFC ya normalizado: minúsculas y espacios no son error', () => {
    expect(
      issuesOf({ ...LEGAL_PERSON_VALUES, taxId: '  acm800101ab1 ' }),
    ).toEqual({});
  });

  it('rechaza un régimen que no corresponde al tipo de persona', () => {
    expect(
      issuesOf({ ...LEGAL_PERSON_VALUES, taxRegimeCode: '605' }).taxRegimeCode,
    ).toBe('Este régimen fiscal no aplica a personas morales');
  });

  it('rechaza un uso de CFDI exclusivo de personas físicas en una moral', () => {
    expect(
      issuesOf({ ...LEGAL_PERSON_VALUES, invoiceUsageCode: 'D01' })
        .invoiceUsageCode,
    ).toBe('Este uso de CFDI no aplica a personas morales');
  });

  it('rechaza un uso de CFDI que el régimen elegido no permite', () => {
    expect(
      issuesOf({ ...NATURAL_PERSON_VALUES, invoiceUsageCode: 'G03' })
        .invoiceUsageCode,
    ).toBe('Este uso de CFDI no está permitido para el régimen 605');
  });

  it('acepta S01 con cualquier régimen', () => {
    expect(
      issuesOf({ ...NATURAL_PERSON_VALUES, invoiceUsageCode: 'S01' }),
    ).toEqual({});
  });
});

describe('findTaxIdIssue', () => {
  it.each(['XAXX010101000', 'XEXX010101000'])(
    'rechaza el RFC genérico %s',
    (taxId) => {
      expect(findTaxIdIssue(taxId, 'NATURAL_PERSON')).toMatch(
        /No se aceptan RFC genéricos/,
      );
    },
  );

  it('rechaza una fecha imposible dentro del RFC', () => {
    expect(findTaxIdIssue('ACM801301AB1', 'LEGAL_PERSON')).toBe(
      'La fecha contenida en el RFC no es válida.',
    );
  });
});

describe('conversión entre formulario y API', () => {
  it('normaliza al enviar: recorta la razón social y el RFC, y pone el RFC en mayúsculas', () => {
    expect(
      toTaxDetailsPayload({
        ...LEGAL_PERSON_VALUES,
        legalName: '  ACME SA DE CV  ',
        taxId: ' acm800101ab1 ',
        taxPostalCode: '06600',
      }),
    ).toEqual(LEGAL_PERSON_VALUES);
  });

  it('conserva el código postal como texto, con su cero inicial', () => {
    expect(toTaxDetailsPayload(LEGAL_PERSON_VALUES).taxPostalCode).toBe(
      '06600',
    );
  });

  it('sin datos registrados arranca con el formulario vacío', () => {
    expect(toTaxDetailsFormValues(null)).toEqual({
      personType: '',
      legalName: '',
      taxId: '',
      invoiceUsageCode: '',
      taxRegimeCode: '',
      taxPostalCode: '',
    });
  });
});

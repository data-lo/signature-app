import { translate, type MessageKey, type Translate } from '@/lib/i18n/global-translator';
import type { TaxPersonType } from '../_interfaces/tax-details.interface';

/**
 * Catálogos del SAT para los datos fiscales del receptor de un CFDI 4.0: `c_RegimenFiscal` y
 * `c_UsoCFDI`, con la columna "Régimen fiscal receptor" de este último.
 *
 * **Es copia del catálogo del backend** (`signature-server`, `sat-tax-catalogs.ts`), que es quien
 * de verdad valida. Aquí sirve para llenar los selectores y avisar antes de enviar; si el SAT
 * publica una revisión, hay que cambiar los dos.
 *
 * Fuera del catálogo de uso, igual que en el backend: `CP01` (Pagos) y `CN01` (Nómina), que no
 * aplican a quien compra un servicio.
 */

/** Una clave de `c_RegimenFiscal` y los tipos de persona que pueden tributar en ella. */
export interface SatTaxRegime {
  code: string;
  description: string;
  personTypes: readonly TaxPersonType[];
}

/** Una clave de `c_UsoCFDI` con los tipos de persona y regímenes que la admiten. */
export interface SatInvoiceUsage {
  code: string;
  description: string;
  personTypes: readonly TaxPersonType[];
  taxRegimeCodes: readonly string[];
}

const NATURAL: TaxPersonType = 'NATURAL_PERSON';
const LEGAL: TaxPersonType = 'LEGAL_PERSON';
const BOTH: readonly TaxPersonType[] = [NATURAL, LEGAL];

/** Catálogo del SAT cuya descripción se traduce. */
export type SatCatalog = 'taxRegimes' | 'invoiceUsages';

/**
 * Descripción de una clave del SAT en el idioma elegido. El catálogo conserva el texto oficial en
 * español; las traducciones viven en `billing.satCatalog.<catálogo>.<clave>`.
 *
 * @param catalog - Catálogo de la clave: regímenes fiscales o usos de CFDI.
 * @param code - Clave del catálogo, por ejemplo `'601'` o `'G03'`.
 * @param t - Traductor; por omisión, el global.
 * @returns La descripción traducida.
 *
 * @throws Nunca lanza: una clave fuera del catálogo devuelve la propia clave de mensaje.
 *
 * @example
 * ```ts
 * satCatalogDescription('invoiceUsages', 'G03'); // 'Gastos en general' (es) | 'General expenses' (en)
 * ```
 */
export function satCatalogDescription(
  catalog: SatCatalog,
  code: string,
  t: Translate = translate,
): string {
  return t(`billing.satCatalog.${catalog}.${code}` as MessageKey);
}

/** `c_RegimenFiscal`, vigente para CFDI 4.0. */
export const SAT_TAX_REGIMES: readonly SatTaxRegime[] = [
  {
    code: '601',
    description: 'General de Ley Personas Morales',
    personTypes: [LEGAL],
  },
  {
    code: '603',
    description: 'Personas Morales con Fines no Lucrativos',
    personTypes: [LEGAL],
  },
  {
    code: '605',
    description: 'Sueldos y Salarios e Ingresos Asimilados a Salarios',
    personTypes: [NATURAL],
  },
  { code: '606', description: 'Arrendamiento', personTypes: [NATURAL] },
  {
    code: '607',
    description: 'Régimen de Enajenación o Adquisición de Bienes',
    personTypes: [NATURAL],
  },
  { code: '608', description: 'Demás ingresos', personTypes: [NATURAL] },
  {
    code: '610',
    description:
      'Residentes en el Extranjero sin Establecimiento Permanente en México',
    personTypes: BOTH,
  },
  {
    code: '611',
    description: 'Ingresos por Dividendos (socios y accionistas)',
    personTypes: [NATURAL],
  },
  {
    code: '612',
    description:
      'Personas Físicas con Actividades Empresariales y Profesionales',
    personTypes: [NATURAL],
  },
  {
    code: '614',
    description: 'Ingresos por intereses',
    personTypes: [NATURAL],
  },
  {
    code: '615',
    description: 'Régimen de los ingresos por obtención de premios',
    personTypes: [NATURAL],
  },
  {
    code: '616',
    description: 'Sin obligaciones fiscales',
    personTypes: [NATURAL],
  },
  {
    code: '620',
    description:
      'Sociedades Cooperativas de Producción que optan por diferir sus ingresos',
    personTypes: [LEGAL],
  },
  { code: '621', description: 'Incorporación Fiscal', personTypes: [NATURAL] },
  {
    code: '622',
    description: 'Actividades Agrícolas, Ganaderas, Silvícolas y Pesqueras',
    personTypes: [LEGAL],
  },
  {
    code: '623',
    description: 'Opcional para Grupos de Sociedades',
    personTypes: [LEGAL],
  },
  { code: '624', description: 'Coordinados', personTypes: [LEGAL] },
  {
    code: '625',
    description:
      'Régimen de las Actividades Empresariales con ingresos a través de Plataformas Tecnológicas',
    personTypes: [NATURAL],
  },
  {
    code: '626',
    description: 'Régimen Simplificado de Confianza',
    personTypes: BOTH,
  },
];

/** Regímenes que admiten adquisiciones, gastos e inversiones (`G01`–`G03`, `I01`–`I08`). */
const BUSINESS_REGIMES = [
  '601',
  '603',
  '606',
  '612',
  '620',
  '621',
  '622',
  '623',
  '624',
  '625',
  '626',
];

/** Regímenes que admiten deducciones personales (`D01`–`D10`); todos de persona física. */
const PERSONAL_DEDUCTION_REGIMES = [
  '605',
  '606',
  '607',
  '608',
  '611',
  '612',
  '614',
  '615',
  '625',
];

/**
 * Arma un uso de adquisición, gasto o inversión.
 *
 * @param code - Clave de `c_UsoCFDI`.
 * @param description - Descripción del SAT.
 * @returns La entrada del catálogo.
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * businessUsage('G03', 'Gastos en general');
 * ```
 */
function businessUsage(code: string, description: string): SatInvoiceUsage {
  return {
    code,
    description,
    personTypes: BOTH,
    taxRegimeCodes: BUSINESS_REGIMES,
  };
}

/**
 * Arma un uso de deducción personal (sólo persona física).
 *
 * @param code - Clave de `c_UsoCFDI`.
 * @param description - Descripción del SAT.
 * @returns La entrada del catálogo.
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * personalDeductionUsage('D04', 'Donativos');
 * ```
 */
function personalDeductionUsage(
  code: string,
  description: string,
): SatInvoiceUsage {
  return {
    code,
    description,
    personTypes: [NATURAL],
    taxRegimeCodes: PERSONAL_DEDUCTION_REGIMES,
  };
}

/** `c_UsoCFDI` vigente para CFDI 4.0, sin `CP01` ni `CN01`. */
export const SAT_INVOICE_USAGES: readonly SatInvoiceUsage[] = [
  businessUsage('G01', 'Adquisición de mercancías'),
  businessUsage('G02', 'Devoluciones, descuentos o bonificaciones'),
  businessUsage('G03', 'Gastos en general'),
  businessUsage('I01', 'Construcciones'),
  businessUsage('I02', 'Mobiliario y equipo de oficina por inversiones'),
  businessUsage('I03', 'Equipo de transporte'),
  businessUsage('I04', 'Equipo de computo y accesorios'),
  businessUsage('I05', 'Dados, troqueles, moldes, matrices y herramental'),
  businessUsage('I06', 'Comunicaciones telefónicas'),
  businessUsage('I07', 'Comunicaciones satelitales'),
  businessUsage('I08', 'Otra maquinaria y equipo'),
  personalDeductionUsage(
    'D01',
    'Honorarios médicos, dentales y gastos hospitalarios',
  ),
  personalDeductionUsage(
    'D02',
    'Gastos médicos por incapacidad o discapacidad',
  ),
  personalDeductionUsage('D03', 'Gastos funerales'),
  personalDeductionUsage('D04', 'Donativos'),
  personalDeductionUsage(
    'D05',
    'Intereses reales efectivamente pagados por créditos hipotecarios (casa habitación)',
  ),
  personalDeductionUsage('D06', 'Aportaciones voluntarias al SAR'),
  personalDeductionUsage('D07', 'Primas por seguros de gastos médicos'),
  personalDeductionUsage('D08', 'Gastos de transportación escolar obligatoria'),
  personalDeductionUsage(
    'D09',
    'Depósitos en cuentas para el ahorro, primas que tengan como base planes de pensiones',
  ),
  personalDeductionUsage(
    'D10',
    'Pagos por servicios educativos (colegiaturas)',
  ),
  {
    code: 'S01',
    description: 'Sin efectos fiscales',
    personTypes: BOTH,
    taxRegimeCodes: SAT_TAX_REGIMES.map((regime) => regime.code),
  },
];

/**
 * Busca una clave de régimen fiscal.
 *
 * @param code - Clave de tres dígitos.
 * @returns La entrada del catálogo, o `undefined` si no existe.
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * findSatTaxRegime('626')?.description; // 'Régimen Simplificado de Confianza'
 * ```
 */
export function findSatTaxRegime(code: string): SatTaxRegime | undefined {
  return SAT_TAX_REGIMES.find((regime) => regime.code === code);
}

/**
 * Busca una clave de uso de CFDI.
 *
 * @param code - Clave de tres caracteres.
 * @returns La entrada del catálogo, o `undefined` si no existe.
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * findSatInvoiceUsage('G03')?.description; // 'Gastos en general'
 * ```
 */
export function findSatInvoiceUsage(code: string): SatInvoiceUsage | undefined {
  return SAT_INVOICE_USAGES.find((usage) => usage.code === code);
}

/**
 * Los regímenes en los que puede tributar un tipo de persona; sin tipo, todos.
 *
 * @param personType - Tipo de persona elegido, o cadena vacía si aún no se elige.
 * @returns Los regímenes aplicables, en el orden del catálogo.
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * regimesForPersonType('LEGAL_PERSON').map((r) => r.code); // ['601', '603', '610', …]
 * ```
 */
export function regimesForPersonType(
  personType: TaxPersonType | '',
): SatTaxRegime[] {
  return SAT_TAX_REGIMES.filter(
    (regime) => !personType || regime.personTypes.includes(personType),
  );
}

/**
 * Los usos de CFDI que admiten el tipo de persona y el régimen elegidos. Lo que aún no se elige
 * no filtra.
 *
 * @param personType - Tipo de persona, o cadena vacía.
 * @param taxRegimeCode - Régimen elegido, o cadena vacía.
 * @returns Los usos aplicables, en el orden del catálogo.
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * usagesFor('NATURAL_PERSON', '605').map((u) => u.code); // ['D01', …, 'D10', 'S01']
 * ```
 */
export function usagesFor(
  personType: TaxPersonType | '',
  taxRegimeCode: string,
): SatInvoiceUsage[] {
  return SAT_INVOICE_USAGES.filter(
    (usage) =>
      (!personType || usage.personTypes.includes(personType)) &&
      (!taxRegimeCode || usage.taxRegimeCodes.includes(taxRegimeCode)),
  );
}

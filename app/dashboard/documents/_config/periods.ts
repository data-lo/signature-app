export type DocumentPeriod = 'sevenDays' | 'thirtyDays' | 'thisMonth';

export const DOCUMENT_PERIODS: readonly DocumentPeriod[] = ['sevenDays', 'thirtyDays', 'thisMonth'];

export const DOCUMENT_PERIOD_LABELS = {
  sevenDays: 'documents.filters.lastSevenDays',
  thirtyDays: 'documents.filters.lastThirtyDays',
  thisMonth: 'documents.filters.thisMonth',
} as const;

function localDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function periodDates(period: DocumentPeriod, today = new Date()) {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (period === 'thisMonth') start.setDate(1);
  else start.setDate(start.getDate() - (period === 'sevenDays' ? 6 : 29));
  return { createdFrom: localDate(start), createdTo: localDate(today) };
}

export function findDocumentPeriod(createdFrom: string, createdTo: string, today = new Date()) {
  return DOCUMENT_PERIODS.find((period) => {
    const range = periodDates(period, today);
    return range.createdFrom === createdFrom && range.createdTo === createdTo;
  });
}

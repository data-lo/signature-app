'use client';

import { useLocale, useTranslations } from 'next-intl';
import { AlertCircle, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { EMPTY_DATE_PLACEHOLDER } from '@/lib/format-datetime';
import type { PublicDocumentView } from '../_requests';
import { AuditXmlDownload } from './AuditXmlDownload';
import { SealDownloads } from './SealDownloads';

interface Props {
  document: PublicDocumentView;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

function formatCardDateTime(value: string, locale: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return EMPTY_DATE_PLACEHOLDER;
  const language = locale === 'es' ? 'es-MX' : 'en-US';
  const datePart = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
  const timePart = new Intl.DateTimeFormat(language, { hour: 'numeric', minute: '2-digit' }).format(date);
  return `${datePart} · ${timePart}`;
}

export default function ConservationCard({ document, onRefresh, isRefreshing = false }: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const record = document.conservationRecord;
  const certificate = document.integrityTsaCertificate;
  const hasFiles = Boolean(document.sealEvidence.integrityFileBase64 || document.sealEvidence.timestampFileBase64 || document.downloads.canonical);

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="space-y-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-base font-semibold">{t('documentDetail.completed.conservationRecord')}</h2>
            {record?.issuedAt && <p className="text-sm text-muted-foreground">{t('documentDetail.completed.issued')} {formatCardDateTime(record.issuedAt, locale)}</p>}
          </div>
          {record && <span className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">NOM-151</span>}
        </div>
        {!record && (
          <div role="status" className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p>{t('documentDetail.completed.conservationNotGenerated')}</p>
          </div>
        )}
        {!record && document.sealingPending && onRefresh && <Button isLoading={isRefreshing} loadingText={t('documentDetail.completed.refreshing')} type="button" variant="secondary" onClick={onRefresh}>{t('documentDetail.completed.refreshConservation')}</Button>}
        {(record?.tsaCertificate || record?.serialNumber || certificate) && <dl className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {record?.tsaCertificate && <div className="sm:col-span-2"><dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('documentDetail.completed.tsaCertificate')}</dt><dd className="mt-1 break-all text-sm">{record.tsaCertificate}</dd></div>}
          {record?.serialNumber && <div><dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('documentDetail.completed.serialNumber')}</dt><dd className="mt-1 break-all font-mono text-sm">{record.serialNumber}</dd></div>}
          {certificate && <><div><dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('documentDetail.completed.tsaSerial')}</dt><dd className="mt-1 inline-block break-all rounded-md border bg-muted/40 px-2 py-1 font-mono text-sm">{certificate.serialNumber}</dd></div><div><dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('documentDetail.completed.tsaIssued')}</dt><dd className="mt-1 text-sm">{formatCardDateTime(certificate.issuedAt, locale)}</dd></div></>}
        </dl>}
      </div>
      {record && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/30 px-5 py-4 sm:px-6">
        <AuditXmlDownload documentId={document.id} compact />
        <div className="flex flex-wrap items-center gap-2">
          {document.sealingPending && onRefresh && <Button isLoading={isRefreshing} loadingText={t('documentDetail.completed.refreshing')} type="button" variant="secondary" onClick={onRefresh}>{t('documentDetail.completed.refreshConservation')}</Button>}
          {hasFiles && <DropdownMenu><DropdownMenuTrigger render={<Button type="button" variant="secondary" />}>{t('documentDetail.completed.moreFiles')}<ChevronDown /></DropdownMenuTrigger><DropdownMenuContent align="end"><SealDownloads documentId={document.id} downloads={document.downloads} sealEvidence={document.sealEvidence} menu /></DropdownMenuContent></DropdownMenu>}
        </div>
      </div>}
    </section>
  );
}

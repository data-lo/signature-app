'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { PublicSigner } from '../_requests';
import { SignerEvidenceCard } from './SignerEvidenceCard';

export default function SignerEvidenceDialog({ signer, onClose }: { signer: PublicSigner | null | undefined; onClose: () => void }) {
  const t = useTranslations('documentDetail');
  return (
    <Dialog open={Boolean(signer)} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="flex max-h-[min(85vh,42rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
        <DialogHeader className="border-b border-border px-5 py-5 sm:px-7">
          <DialogTitle className="text-xl font-semibold">{t('completed.signerInformation')}</DialogTitle>
          <DialogDescription>{t('completed.signerEvidence', { name: signer?.name ?? '' })}</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-7">
          {signer && <SignerEvidenceCard key={signer.id} signer={signer} framed={false} compactSignature />}
        </div>
        <div className="flex items-center justify-end gap-3 border-t border-border bg-muted/30 px-5 py-4 sm:px-7">
          <Button type="button" variant="secondary" onClick={onClose}>{t('close')}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

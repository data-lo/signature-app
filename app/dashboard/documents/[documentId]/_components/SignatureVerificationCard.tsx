'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Mail, Signature } from 'lucide-react';

export interface SignatureVerificationProps {
  /** true una vez emitido el primer código: cambia el botón por el campo del código. */
  codeRequested: boolean;
  /**
   * `null` mientras no se ha pedido ningún código; `false` cuando el backend lo emitió pero no
   * pudo mandar el correo — ahí se avisa de forma persistente, porque un toast se va y el usuario
   * se quedaría esperando un correo que no va a llegar.
   */
  codeEmailDelivered: boolean | null;
  codeInput: string;
  isRequestingCode: boolean;
  isVerifyingCode: boolean;
  onCodeInputChange: (value: string) => void;
  onRequestCode: () => void;
  onVerifyCode: () => void;
  /** Integra los controles en el panel existente, sin una tarjeta adicional. */
  inline?: boolean;
  /** En FIEL el código se verifica antes de confirmar; no firma el documento. */
  verificationOnly?: boolean;
}

/** Autorización de la firma con código de validación (2FA) cuando el documento la exige. */
export default function SignatureVerificationCard({
  codeRequested,
  codeEmailDelivered,
  codeInput,
  isRequestingCode,
  isVerifyingCode,
  onCodeInputChange,
  onRequestCode,
  onVerifyCode,
  inline = false,
  verificationOnly = false,
}: SignatureVerificationProps) {
  const t = useTranslations('documentDetail');
  return (
    <div className={inline ? 'flex flex-col gap-3' : 'flex flex-col gap-2 rounded-lg border border-border p-4'}>
      {inline ? <Alert className="border-amber-300 bg-amber-50 text-amber-900 has-[>svg]:gap-x-2 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
        <Mail aria-hidden="true" />
        <AlertDescription className="text-amber-900 dark:text-amber-200">{codeEmailDelivered === false || (codeRequested && codeEmailDelivered === null) ? t('verification.needCode') : codeRequested ? t('verification.enterCode') : t('verification.willSend')}</AlertDescription>
      </Alert> : <>
        <p className="text-sm font-medium text-foreground">{t('verification.authorizeTitle')}</p>
        <p className="text-sm text-muted-foreground">{t('verification.authorizeDescription')}</p>
      </>}
      {codeEmailDelivered === false && (
        <p className="rounded-md border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
          {t('verification.undelivered')}
        </p>
      )}
      {!codeRequested ? (
        <Button
          type="button"
          className={inline ? 'h-11 w-full text-base font-semibold' : 'w-full'}
          disabled={isRequestingCode}
          onClick={onRequestCode}
        >
          {isRequestingCode ? t('verification.sending') : inline ? t('verification.send') : t('verification.validate')}
        </Button>
      ) : (
        <>
          <Input
            inputMode="numeric"
            aria-label={t('verification.codeLabel')}
            className={inline ? 'h-11 text-base' : undefined}
            placeholder={t('verification.codeLabel')}
            value={codeInput}
            onChange={(e) => onCodeInputChange(e.target.value)}
          />
          <Button
            type="button"
            className={inline ? 'h-11 w-full text-base font-semibold' : 'w-full'}
            disabled={isVerifyingCode || !codeInput}
            onClick={onVerifyCode}
          >
            {inline && !verificationOnly && <Signature aria-hidden="true" />}
            {isVerifyingCode ? t('verification.verifying') : inline && !verificationOnly ? t('sign.sign') : t('verification.verify')}
          </Button>
          <Button
            type="button"
            variant={inline ? 'outline' : 'ghost'}
            className={inline ? 'h-11 w-full' : undefined}
            disabled={isRequestingCode}
            onClick={onRequestCode}
          >
            {t('verification.resend')}
          </Button>
        </>
      )}
    </div>
  );
}

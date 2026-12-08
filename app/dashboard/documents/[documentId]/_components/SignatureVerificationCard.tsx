'use client';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Mail, Signature } from 'lucide-react';
import { UNDELIVERED_CODE_MESSAGE } from '../_hooks/useRequestVerificationCode';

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
  return (
    <div className={inline ? 'flex flex-col gap-3' : 'flex flex-col gap-2 rounded-lg border border-border p-4'}>
      {inline ? <Alert className="border-amber-300 bg-amber-50 text-amber-900 has-[>svg]:gap-x-2 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
        <Mail aria-hidden="true" />
        <AlertDescription className="text-amber-900 dark:text-amber-200">{codeEmailDelivered === false || (codeRequested && codeEmailDelivered === null) ? 'Para autorizar tu firma, necesitas un código de seguridad por correo electrónico.' : codeRequested ? 'Ingresa el código de seguridad enviado a tu correo electrónico para autorizar tu firma.' : 'Para autorizar tu firma, enviaremos un código de seguridad a tu correo electrónico.'}</AlertDescription>
      </Alert> : <>
        <p className="text-sm font-medium text-foreground">Autoriza tu firma con código de validación</p>
        <p className="text-sm text-muted-foreground">Te enviaremos un código para validar tu firma</p>
      </>}
      {codeEmailDelivered === false && (
        <p className="rounded-md border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
          {UNDELIVERED_CODE_MESSAGE}
        </p>
      )}
      {!codeRequested ? (
        <Button
          type="button"
          className={inline ? 'h-11 w-full text-base font-semibold' : 'w-full'}
          disabled={isRequestingCode}
          onClick={onRequestCode}
        >
          {isRequestingCode ? 'Enviando código...' : inline ? 'Enviar código' : 'Validar mi firma'}
        </Button>
      ) : (
        <>
          <Input
            inputMode="numeric"
            aria-label="Código de verificación"
            className={inline ? 'h-11 text-base' : undefined}
            placeholder="Código de verificación"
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
            {isVerifyingCode ? 'Verificando...' : inline && !verificationOnly ? 'Firmar' : 'Verificar código'}
          </Button>
          <Button
            type="button"
            variant={inline ? 'outline' : 'ghost'}
            className={inline ? 'h-11 w-full' : undefined}
            disabled={isRequestingCode}
            onClick={onRequestCode}
          >
            Reenviar código
          </Button>
        </>
      )}
    </div>
  );
}

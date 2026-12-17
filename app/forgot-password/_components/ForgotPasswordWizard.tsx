'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import EmailRequestStep from './EmailRequestStep';
import SecurityCodeStep from './SecurityCodeStep';
import NewPasswordStep from './NewPasswordStep';

type Step = 'email' | 'otp' | 'reset';

/**
 * Wizard de un solo componente (email → OTP → nueva contraseña), sin cambiar de URL entre
 * pasos — ver historia "Recuperación de Contraseña mediante Código de Verificación OTP". Evita
 * el bug ya encontrado en el flujo de registro (middleware.ts no reconocía una ruta nueva como
 * pública) y no necesita puentear estado entre páginas vía localStorage.
 */
export default function ForgotPasswordWizard() {
  const t = useTranslations('auth.forgotPassword');
  const router = useRouter();
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [resetToken, setResetToken] = useState('');

  return (
    <div>
      {step === 'email' && (
        <EmailRequestStep
          onSuccess={(submittedEmail) => {
            setEmail(submittedEmail);
            setStep('otp');
          }}
        />
      )}

      {step === 'otp' && (
        <SecurityCodeStep
          email={email}
          onSuccess={(token) => {
            setResetToken(token);
            setStep('reset');
          }}
        />
      )}

      {step === 'reset' && (
        <NewPasswordStep
          resetToken={resetToken}
          onSuccess={() => router.push('/login?reset=1')}
        />
      )}
      <p className="mt-8 text-center text-base text-[#68717c]">
        <Link href="/login" className="text-[#3a5895] underline-offset-2 hover:text-[#2a407a] hover:underline focus-visible:underline">
          {t('backToLogin')}
        </Link>
      </p>
    </div>
  );
}

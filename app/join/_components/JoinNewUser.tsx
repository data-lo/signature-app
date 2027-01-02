'use client';

import { ActionFooter } from '@/components/ui/action-footer';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';

interface JoinNewUserProps {
  /** RFC que se consultó y no tiene cuenta. Se muestra para que la persona detecte un error de captura. */
  rfc: string;
  /** Lleva al registro con el RFC y el token de la invitación. */
  onCreateAccount: () => void;
  /** Vuelve a pedir el RFC. */
  onUseAnotherRfc: () => void;
}

/**
 * Lo que ve la persona invitada cuando su RFC todavía no tiene cuenta.
 *
 * No se redirige sola al registro: un RFC mal tecleado caería en el formulario de alta con un RFC
 * equivocado, y la persona no sabría que ya tenía cuenta. Por eso se muestra el RFC consultado y
 * se ofrece corregirlo antes de crear nada.
 *
 * @param props - RFC consultado y las dos acciones posibles.
 * @returns El aviso de RFC no registrado con sus dos botones.
 *
 * @example
 * ```tsx
 * <JoinNewUser rfc="XAXX010101000" onCreateAccount={goToSignup} onUseAnotherRfc={reset} />
 * ```
 */
export default function JoinNewUser({
  rfc,
  onCreateAccount,
  onUseAnotherRfc,
}: JoinNewUserProps) {
  const t = useTranslations('auth.join.newUser');
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium text-foreground">
          {t('notFound')}
        </p>
        <p className="text-sm text-muted-foreground">
          {t.rich('checkedTaxId', {
            rfc,
            strong: (chunks) => <strong className="font-mono">{chunks}</strong>,
          })}
        </p>
        <p className="text-sm text-muted-foreground">
          {t('createAccountHint')}
        </p>
      </div>

      <ActionFooter>
        <Button
          type="button"
          variant="secondary"
          onClick={onUseAnotherRfc}
        >
          {t('useAnotherTaxId')}
        </Button>
        <Button type="button" onClick={onCreateAccount}>
          {t('createAccount')}
        </Button>
      </ActionFooter>
    </div>
  );
}

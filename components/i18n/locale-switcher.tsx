'use client';

import { Button } from '@/components/ui/button';

import Cookies from 'js-cookie';
import { Languages } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  LOCALE_COOKIE_MAX_AGE_DAYS,
  LOCALE_COOKIE_NAME,
  LOCALES,
  isAppLocale,
} from '@/i18n/config';

/**
 * Guarda el idioma elegido en la cookie que lee el servidor.
 *
 * La cookie dura un año y es de todo el sitio, así que la preferencia se conserva al recargar y
 * en visitas posteriores, con o sin sesión iniciada.
 *
 * @param locale - Idioma elegido.
 * @returns Nada.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * persistLocale('en');
 * ```
 */
export function persistLocale(locale: string): void {
  Cookies.set(LOCALE_COOKIE_NAME, locale, {
    expires: LOCALE_COOKIE_MAX_AGE_DAYS,
    path: '/',
    sameSite: 'lax',
  });
}

/**
 * Selector de idioma de la interfaz (español / inglés).
 *
 * Al elegir, guarda la cookie y pide al servidor que vuelva a renderizar la ruta actual
 * (`router.refresh()`): los mensajes salen del layout raíz, así que no hace falta recargar la
 * página ni se pierde el estado de los componentes cliente.
 *
 * @param props.className - Clases del disparador, para ajustarlo a la barra donde se monta.
 * @param props.showLabel - Muestra el nombre del idioma junto al icono.
 * @returns El menú desplegable del selector.
 *
 * @throws Nada.
 *
 * @example
 * ```tsx
 * <LocaleSwitcher showLabel />
 * ```
 */
export function LocaleSwitcher({
  className,
  showLabel = false,
}: {
  className?: string;
  showLabel?: boolean;
}) {
  const t = useTranslations('common.localeSwitcher');
  const locale = useLocale();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleChange = (value: string) => {
    if (!isAppLocale(value) || value === locale) return;
    persistLocale(value);
    startTransition(() => router.refresh());
  };

  return (
    <Tooltip>
      <DropdownMenu>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              type="button"
              aria-label={t('label')}
              disabled={isPending}
              data-testid="locale-switcher"
              render={<Button isLoading={isPending} iconOnly={!showLabel} aria-label={t('label')} variant="ghost" className={className} />}
            />
          }
        >
          <Languages className="size-4" />
          {showLabel && <span>{t(locale)}</span>}
        </TooltipTrigger>
        <DropdownMenuContent align="start" className="w-40">
          <DropdownMenuRadioGroup value={locale} onValueChange={handleChange}>
            {LOCALES.map((option) => (
              <DropdownMenuRadioItem
                key={option}
                value={option}
                lang={option}
                data-testid={`locale-option-${option}`}
              >
                {t(option)}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <TooltipContent side="top">{t('label')}</TooltipContent>
    </Tooltip>
  );
}

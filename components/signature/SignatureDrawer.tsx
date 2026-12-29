'use client';

import { useTranslations } from 'next-intl';
import { ErrorAlert } from '@/components/ui/error-alert';
import { useRef, useState } from 'react';
import { Eraser } from 'lucide-react';
import { ActionFooter } from '@/components/ui/action-footer';
import { Button } from '@/components/ui/button';
import SignaturePad, { type SignaturePadHandle } from './SignaturePad';

/**
 * El canvas con sus acciones: limpiar, guardar y —opcionalmente— cancelar.
 *
 * Envuelve a `SignaturePad` (que sólo sabe de trazos) con lo que las dos pantallas necesitan
 * igual, para que la web y el celular no acaben con dos versiones de las mismas reglas: no se
 * puede guardar un canvas vacío, y un trazo que al recortarse no deja píxeles se trata como vacío
 * en vez de subir un PNG en blanco.
 */
export default function SignatureDrawer({
  onSave,
  onCancel,
  saving = false,
  height,
  saveLabel,
  alignActions = 'default',
}: {
  onSave: (png: Blob) => void;
  onCancel?: () => void;
  saving?: boolean;
  height?: number;
  saveLabel?: string;
  alignActions?: 'default' | 'end';
}) {
  const t = useTranslations('signing.drawer');
  const tc = useTranslations('common.actions');
  const padRef = useRef<SignaturePadHandle>(null);
  const [hasStroke, setHasStroke] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    setError(null);

    const png = await padRef.current?.toPngBlob();

    if (!png) {
      // Defensa real, no teórica: un trazo de un solo píxel transparente pasa `hasStroke` pero no
      // deja nada que recortar, y subirlo guardaría una firma en blanco.
      setError(t('emptyError'));
      return;
    }

    onSave(png);
  }

  function handleClear() {
    padRef.current?.clear();
    setError(null);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-lg border border-dashed bg-white">
        <SignaturePad
          ref={padRef}
          height={height}
          disabled={saving}
          onStrokeChange={setHasStroke}
        />
      </div>

      <p className="text-xs text-muted-foreground">
        {t('hint')}
      </p>

      {error && <ErrorAlert message={<>{error}</>} />}

      <ActionFooter className="flex-wrap">
        {onCancel && (
          <Button
            type="button"
            variant="ghost"
            onClick={onCancel}
            disabled={saving}
          >
            {t('cancel')}
          </Button>
        )}

        <Button
          type="button"
          variant="ghost"
          onClick={handleClear}
          disabled={!hasStroke || saving}
        >
          <Eraser aria-hidden />
          {t('clear')}
        </Button>

        <Button
          isLoading={saving}
          fitLabel loadingText={tc('saving')}
          type="button"
          className={alignActions === 'end' ? 'ml-auto' : undefined}
          onClick={handleSave}
          disabled={!hasStroke}
        >
          {saveLabel ?? tc('save')}
        </Button>
      </ActionFooter>
    </div>
  );
}

'use client';

import { useTranslations } from 'next-intl';
import { ErrorAlert } from '@/components/ui/error-alert';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Signature } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { TextField } from '@/components/form/text-field';
import EfirmaFilePicker from './EfirmaFilePicker';
import {
  advancedSignatureSchema,
  type AdvancedSignatureFormValues,
} from '../_schemas';
import { Form } from '@/components/form/form';

export interface AdvancedSignatureSubmitValues {
  password: string;
  keyFile: File;
  cerFile: File;
}

interface AdvancedSignatureDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: AdvancedSignatureSubmitValues) => void;
  /** true mientras se valida la e.firma y se firma en el backend — deshabilita el formulario
   * completo para evitar envíos duplicados. */
  confirming: boolean;
}

export default function AdvancedSignatureDialog({
  open,
  onOpenChange,
  onSubmit,
  confirming,
}: AdvancedSignatureDialogProps) {
  const t = useTranslations('documentDetail');
  const [keyFile, setKeyFile] = useState<File | null>(null);
  const [cerFile, setCerFile] = useState<File | null>(null);
  const [missingFilesError, setMissingFilesError] = useState<string | null>(
    null,
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AdvancedSignatureFormValues>({
    resolver: zodResolver(advancedSignatureSchema),
  });

  // Al cerrar (cancelar o tras firmar con éxito) se limpia todo — reabrir el diálogo nunca debe
  // arrastrar archivos/contraseña de un intento anterior.
  useEffect(() => {
    if (!open) {
      reset();
      setKeyFile(null);
      setCerFile(null);
      setMissingFilesError(null);
    }
  }, [open, reset]);

  function handleFormSubmit(values: AdvancedSignatureFormValues) {
    if (!keyFile || !cerFile) {
      setMissingFilesError(
        t('fiel.missingFiles'),
      );
      return;
    }
    setMissingFilesError(null);
    onSubmit({ password: values.password, keyFile, cerFile });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('fiel.dialogTitle')}</DialogTitle>
          <DialogDescription>
            {t('fiel.dialogDescription')}
          </DialogDescription>
        </DialogHeader>

        <Form
          onSubmit={handleSubmit(handleFormSubmit)}
          className="flex flex-col gap-4"
        >
          <div className="flex flex-col gap-1">
            <span className="text-sm font-medium text-foreground">
              {t('fiel.privateKey')}
            </span>
            <EfirmaFilePicker
              extension="key"
              fileLabel={t('fiel.privateKeyLower')}
              onFileSelected={setKeyFile}
            />
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-sm font-medium text-foreground">
              {t('fiel.certificate')}
            </span>
            <EfirmaFilePicker
              extension="cer"
              fileLabel={t('fiel.certificateLower')}
              onFileSelected={setCerFile}
            />
          </div>

          <TextField
            id="efirma-password"
            label={t('fiel.password')}
            type="password"
            autoComplete="current-password"
            error={errors.password}
            {...register('password')}
          />

          {missingFilesError && (
            <ErrorAlert message={<>{missingFilesError}</>} />
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              disabled={confirming}
            >
              {t('cancel')}
            </Button>
            <Button fitLabel isLoading={confirming} loadingText={t('fiel.validatingAndSigning')} type="submit">
              <Signature aria-hidden />
              {t('fiel.signDocument')}
            </Button>
          </DialogFooter>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

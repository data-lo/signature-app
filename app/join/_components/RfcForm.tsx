'use client';

import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { FieldGroup } from '@/components/ui/field';
import { TextField } from '@/components/form/text-field';
import { rfcSchema, type RfcFormValues } from '../_schemas';
import { Form } from '@/components/form/form';

interface RfcFormProps {
  onSubmit: (rfc: string) => void;
  submitting?: boolean;
}

export default function RfcForm({ onSubmit, submitting }: RfcFormProps) {
  const t = useTranslations('auth.join.taxIdForm');
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RfcFormValues>({ resolver: zodResolver(rfcSchema) });

  return (
    <Form
      onSubmit={handleSubmit((values) => onSubmit(values.taxId.toUpperCase()))}
      className="flex flex-col gap-4"
    >
      <FieldGroup>
        <TextField
          id="join-rfc"
          label={t('label')}
          maxLength={13}
          error={errors.taxId}
          {...register('taxId')}
        />
      </FieldGroup>

      <Button className="self-end" fitLabel isLoading={submitting} loadingText={t('submitting')} type="submit">
        {t('submit')}
      </Button>
    </Form>
  );
}

'use client';

import { FieldError } from '@/components/ui/field';
import type { FormEventHandler } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Form } from '@/components/form/form';

interface RejectDocumentFormProps {
  /** `register('reason')` del formulario que gobierna la sección. */
  reasonField: UseFormRegisterReturn;
  errorMessage?: string;
  isRejecting: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onCancel: () => void;
}

/** Motivo del rechazo. La validación y el envío los gobierna la sección; aquí solo se dibuja. */
export default function RejectDocumentForm({
  reasonField,
  errorMessage,
  isRejecting,
  onSubmit,
  onCancel,
}: RejectDocumentFormProps) {
  return (
    <Form
      onSubmit={onSubmit}
      className="flex flex-col gap-4"
    >
      <label htmlFor="rejection-reason" className="text-sm font-medium text-foreground">Motivo del rechazo</label>
      <Textarea
        id="rejection-reason"
        placeholder="Explica detalladamente por qué rechazas este documento."
        aria-invalid={Boolean(errorMessage)}
        aria-describedby={errorMessage ? 'rejection-reason-error' : undefined}
        disabled={isRejecting}
        {...reasonField}
      />
      {errorMessage && (
        <FieldError id="rejection-reason-error">{errorMessage}</FieldError>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isRejecting}>
          Cancelar
        </Button>
        <Button type="submit" variant="destructive" disabled={isRejecting}>
          {isRejecting ? 'Rechazando...' : 'Rechazar'}
        </Button>
      </div>
    </Form>
  );
}

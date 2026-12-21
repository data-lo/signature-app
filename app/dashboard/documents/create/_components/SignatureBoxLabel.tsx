import { cn } from '@/lib/utils';

interface SignatureBoxLabelProps {
  signerNumber: number;
  label: string;
  detail: string;
  hasRemoveButton?: boolean;
}

/** El texto escala junto con el cuadro al cambiar el zoom del PDF. */
export default function SignatureBoxLabel({ signerNumber, label, detail, hasRemoveButton = false }: SignatureBoxLabelProps) {
  return (
    <span className="flex w-full min-w-0 flex-col justify-center px-[clamp(3px,6cqw,12px)] text-left leading-tight">
      <span className={cn('truncate text-[clamp(8px,7cqw,16px)] font-semibold', hasRemoveButton && 'pr-[clamp(10px,13cqw,26px)]')}>
        {signerNumber}. <span>{label}</span>
      </span>
      <span className="truncate text-[clamp(7px,6.5cqw,14px)] font-normal opacity-80">{detail}</span>
    </span>
  );
}

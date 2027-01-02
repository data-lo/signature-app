'use client';

import type * as React from 'react';
import { Select as SelectPrimitive } from '@base-ui/react/select';
import { CheckIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Select,
  SelectContent,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export interface MultiSelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface MultiSelectProps {
  options: readonly MultiSelectOption[];
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  name?: string;
  id?: string;
  required?: boolean;
  className?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-invalid'?: React.AriaAttributes['aria-invalid'];
}

/** Selector múltiple controlado o no controlado, con la apariencia del Select. */
export function MultiSelect({
  options,
  value,
  defaultValue,
  onValueChange,
  placeholder = 'Seleccionar',
  disabled,
  name,
  id,
  required,
  className,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  'aria-invalid': ariaInvalid,
}: MultiSelectProps) {
  return (
    <Select
      multiple
      value={value}
      defaultValue={defaultValue}
      onValueChange={(nextValue) => onValueChange?.(nextValue)}
      disabled={disabled}
      name={name}
      required={required}
      items={options.map(({ value: optionValue, label }) => ({ value: optionValue, label }))}
    >
      <SelectTrigger
        id={id}
        className={cn('min-w-0 data-[size=default]:min-h-8 data-[size=default]:h-auto', className)}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-invalid={ariaInvalid}
      >
        <SelectValue className="min-w-0 overflow-hidden">
          {(selected: string[] | null) =>
            selected?.length
              ? <span className="flex min-w-0 items-center gap-1.5">
                  {selected.slice(0, 2).map((item) => {
                    const label = options.find((option) => option.value === item)?.label ?? item;
                    return (
                      <span key={item} title={label} className="min-w-0 truncate rounded-md border border-[#dbe3f0] bg-[#f1f5fb] px-2 py-0.5 text-xs font-medium text-[#304f8c] dark:border-border dark:bg-primary/15 dark:text-blue-200">
                        {label}
                      </span>
                    );
                  })}
                  {selected.length > 2 && (
                    <span className="shrink-0 rounded-md border border-input bg-background px-2 py-0.5 text-xs font-medium text-foreground">
                      +{selected.length - 2}
                    </span>
                  )}
                </span>
              : <span className="text-muted-foreground">{placeholder}</span>
          }
        </SelectValue>
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} className="max-h-[min(19rem,var(--available-height))] p-1.5">
        {options.map((option) => (
          <SelectPrimitive.Item
            key={option.value}
            value={option.value}
            disabled={option.disabled}
            className="relative flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm text-foreground outline-none select-none data-highlighted:bg-muted data-selected:bg-[#f1f5fb] data-selected:font-medium data-selected:text-[#243f75] data-disabled:pointer-events-none data-disabled:opacity-50 dark:data-selected:bg-primary/15 dark:data-selected:text-foreground"
          >
            <SelectPrimitive.ItemText className="min-w-0 flex-1 truncate">
              {option.label}
            </SelectPrimitive.ItemText>
            <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center rounded border border-input bg-background">
              <SelectPrimitive.ItemIndicator className="flex size-5 items-center justify-center rounded border border-[#304f8c] bg-[#304f8c] text-white">
                <CheckIcon className="size-3.5" />
              </SelectPrimitive.ItemIndicator>
            </span>
          </SelectPrimitive.Item>
        ))}
      </SelectContent>
    </Select>
  );
}

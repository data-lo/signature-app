'use client';

import type { ComponentProps } from 'react';
import { TextField } from './text-field';

/** Campo de contraseña con la misma estructura, ayuda y errores que los demás campos. */
export function PasswordInput(props: Omit<ComponentProps<typeof TextField>, 'type'>) {
  return <TextField {...props} type="password" />;
}

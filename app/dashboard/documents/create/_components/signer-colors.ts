import type { CSSProperties } from 'react';

/** Cuenta solo firmantes, independientemente de los testigos intercalados. */
export function signerIndexAt(collaborators: readonly { collaboratorType: string }[], index: number): number {
  return collaborators.slice(0, index).filter((collaborator) => collaborator.collaboratorType === 'SIGNER').length;
}

/** Un color por posición de firmante, compartido entre participantes y ubicación. */
export function signerColors(index: number): { surface: CSSProperties; dot: CSSProperties } {
  const hue = (220 + index * 137.508) % 360;
  return {
    surface: {
      backgroundColor: `hsl(${hue} 65% 93%)`,
      borderColor: `hsl(${hue} 55% 45%)`,
      color: `hsl(${hue} 65% 25%)`,
    },
    dot: { backgroundColor: `hsl(${hue} 55% 45%)` },
  };
}

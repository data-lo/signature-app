'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { DndContext, DragOverlay, PointerSensor, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from '@dnd-kit/core';
import { useTranslations } from 'next-intl';
import { useWatch, type Control, type UseFormGetValues, type UseFormSetValue } from 'react-hook-form';
import { cn } from '@/lib/utils';
import type { PageSizePt, RectLike } from '@/lib/signature-geometry';
import type { CreateDocumentSignaturesFormValues, SignaturePosition, SignerFormValues } from '../_schemas';
import type { PlacedBoxView } from './SignaturePageDropZone';
import { resolveSignatureDrop, type ResolveSignatureDropResult, type SignatureDragPayload } from './resolveSignatureDrop';
import { signerColors, signerIndexAt } from './signer-colors';

export interface PlacementSigner {
  collaboratorIndex: number;
  number: number;
  label: string;
  colorClassName: string;
  dotClassName: string;
  colorStyle: ReturnType<typeof signerColors>;
  participant: SignerFormValues;
  signatures: SignaturePosition[];
}

export interface ActiveSignaturePlacement {
  signer: PlacementSigner;
  kind: 'single' | 'multiple';
}

type Selection = 'auto' | 'idle' | { collaboratorIndex: number; kind: ActiveSignaturePlacement['kind'] };

interface SignaturePlacementContextValue {
  signers: PlacementSigner[];
  boxesByPage: Map<number, PlacedBoxView[]>;
  activePlacement: ActiveSignaturePlacement | null;
  isDragging: boolean;
  rejectedId: string | null;
  rejectionNonce: number;
  requestedPage: { pageNumber: number } | null;
  startPlacement: (collaboratorIndex: number) => void;
  finishPlacement: () => void;
  requestPage: (pageNumber: number) => void;
  placeAtPoint: (pageNumber: number, x: number, y: number, rect: RectLike, size: PageSizePt) => boolean;
  deleteBox: (collaboratorIndex: number, signatureId: string) => void;
  recordPageSize: (pageNumber: number, size: PageSizePt) => void;
}

const SignaturePlacementContext = createContext<SignaturePlacementContextValue | null>(null);

export function useSignaturePlacement() {
  const placement = useContext(SignaturePlacementContext);
  if (!placement) throw new Error('SignaturePlacementProvider is required');
  return placement;
}

interface SignaturePlacementProviderProps {
  control: Control<CreateDocumentSignaturesFormValues>;
  getValues: UseFormGetValues<CreateDocumentSignaturesFormValues>;
  setValue: UseFormSetValue<CreateDocumentSignaturesFormValues>;
  editable: boolean;
  onFocusPreview?: () => void;
  children: ReactNode;
}

/** Comparte la colocación guiada y el arrastre entre el panel de firmantes y el visor. */
export default function SignaturePlacementProvider({ control, getValues, setValue, editable, onFocusPreview, children }: SignaturePlacementProviderProps) {
  const t = useTranslations('documentCreate');
  const collaborators = useWatch({ control, name: 'collaborators' });
  const [selection, setSelection] = useState<Selection>('auto');
  const [activeDrag, setActiveDrag] = useState<SignatureDragPayload | null>(null);
  const [rejectedId, setRejectedId] = useState<string | null>(null);
  const [rejectionNonce, setRejectionNonce] = useState(0);
  const [requestedPage, setRequestedPage] = useState<{ pageNumber: number } | null>(null);
  const pageSizesRef = useRef(new Map<number, PageSizePt>());
  const activeDragRef = useRef(false);
  const rejectionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  const { signers, boxesByPage } = useMemo(() => {
    const signers: PlacementSigner[] = [];
    const boxesByPage = new Map<number, PlacedBoxView[]>();
    collaborators.forEach((collaborator, collaboratorIndex) => {
      if (collaborator.collaboratorType !== 'SIGNER') return;
      const number = signers.length + 1;
      const name = `${collaborator.firstName} ${collaborator.lastName}`.trim().toLocaleLowerCase('es-MX')
        .split(/\s+/).map((part) => part.charAt(0).toLocaleUpperCase('es-MX') + part.slice(1)).join(' ');
      const label = name || t('signerFallback', { number });
      const color = signerColors(signerIndexAt(collaborators, collaboratorIndex));
      const signer = { collaboratorIndex, number, label, colorClassName: '', dotClassName: '', colorStyle: color, participant: collaborator, signatures: collaborator.signatures };
      signers.push(signer);
      for (const [signatureIndex, position] of collaborator.signatures.entries()) {
        const boxes = boxesByPage.get(position.page) ?? [];
        boxes.push({ ...position, collaboratorIndex, label, signerNumber: number, signatureNumber: signatureIndex + 1, colorClassName: '', colorStyle: color.surface });
        boxesByPage.set(position.page, boxes);
      }
    });
    return { signers, boxesByPage };
  }, [collaborators, t]);

  let activePlacement: ActiveSignaturePlacement | null = null;
  if (editable && selection !== 'idle') {
    const signer = selection === 'auto'
      ? signers.find((candidate) => candidate.signatures.length === 0)
      : signers.find((candidate) => candidate.collaboratorIndex === selection.collaboratorIndex);
    if (signer) activePlacement = { signer, kind: 'multiple' };
  }

  // Al regresar al paso 4 se retoma desde el primer firmante pendiente.
  useEffect(() => {
    if (!editable) {
      setSelection('auto');
      setRequestedPage(null);
    }
  }, [editable]);

  const finishPlacement = useCallback(() => {
    const currentIndex = signers.findIndex((signer) => signer.collaboratorIndex === activePlacement?.signer.collaboratorIndex);
    const remaining = [...signers.slice(currentIndex + 1), ...signers.slice(0, Math.max(currentIndex, 0))];
    const next = remaining.find((signer) => signer.signatures.length === 0);
    setSelection(next ? { collaboratorIndex: next.collaboratorIndex, kind: 'multiple' } : 'idle');
  }, [activePlacement, signers]);

  useEffect(() => {
    if (!activePlacement) return;
    function onEscape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !activeDragRef.current) finishPlacement();
    }
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [activePlacement, finishPlacement]);

  // El navegador puede emitir resize durante un arrastre del PDF, lo que cancela el PointerSensor.
  useEffect(() => {
    function suppressPhantomResize(event: Event) {
      if (activeDragRef.current) event.stopImmediatePropagation();
    }
    window.addEventListener('resize', suppressPhantomResize, true);
    return () => {
      window.removeEventListener('resize', suppressPhantomResize, true);
      if (rejectionTimer.current) clearTimeout(rejectionTimer.current);
    };
  }, []);

  function startPlacement(collaboratorIndex: number) {
    const signer = signers.find((candidate) => candidate.collaboratorIndex === collaboratorIndex);
    if (!editable || !signer) return;
    setSelection({ collaboratorIndex, kind: 'multiple' });
    onFocusPreview?.();
  }

  function requestPage(pageNumber: number) {
    setRequestedPage({ pageNumber });
    onFocusPreview?.();
  }

  const recordPageSize = useCallback((pageNumber: number, size: PageSizePt) => {
    pageSizesRef.current.set(pageNumber, size);
  }, []);

  function flashReject(id: string) {
    setRejectedId(id);
    setRejectionNonce((nonce) => nonce + 1);
    if (rejectionTimer.current) clearTimeout(rejectionTimer.current);
    rejectionTimer.current = setTimeout(() => setRejectedId(null), 350);
  }

  function commit(result: ResolveSignatureDropResult, isNew: boolean) {
    if (result.outcome !== 'committed') return false;
    setValue(`collaborators.${result.collaboratorIndex}.signatures`, result.signatures, { shouldDirty: true });
    if (isNew && selection === 'auto' && activePlacement?.signer.collaboratorIndex === result.collaboratorIndex) {
      setSelection({ collaboratorIndex: result.collaboratorIndex, kind: 'multiple' });
    }
    return true;
  }

  function placeAtPoint(pageNumber: number, x: number, y: number, rect: RectLike, size: PageSizePt) {
    if (!activePlacement || !editable || activeDragRef.current || rect.width <= 0 || rect.height <= 0) return false;
    const result = resolveSignatureDrop({
      dragPayload: { type: 'chip', collaboratorIndex: activePlacement.signer.collaboratorIndex },
      pageNumber,
      activeRect: { left: x, top: y, width: 0, height: 0 },
      containerRect: rect,
      pageSize: size,
      collaborators: getValues('collaborators'),
      createId: () => crypto.randomUUID(),
    });
    return commit(result, true);
  }

  function onDragStart(event: DragStartEvent) {
    const payload = event.active.data.current as SignatureDragPayload | undefined;
    if (!editable || !payload) return;
    activeDragRef.current = true;
    setActiveDrag(payload);
  }

  function onDragCancel() {
    activeDragRef.current = false;
    setActiveDrag(null);
  }

  function onDragEnd(event: DragEndEvent) {
    onDragCancel();
    const { active, over } = event;
    const dragPayload = active.data.current as SignatureDragPayload | undefined;
    if (!editable || !dragPayload) return;
    const pageNumber = (over?.data.current as { pageNumber: number } | undefined)?.pageNumber ?? null;
    const result = resolveSignatureDrop({
      dragPayload,
      pageNumber,
      activeRect: active.rect.current.translated,
      containerRect: over?.rect ?? null,
      pageSize: pageNumber === null ? null : pageSizesRef.current.get(pageNumber) ?? null,
      collaborators: getValues('collaborators'),
      createId: () => crypto.randomUUID(),
    });
    if (result.outcome === 'rejected') flashReject(String(active.id));
    else commit(result, dragPayload.type === 'chip');
  }

  const deleteBox = useCallback((collaboratorIndex: number, signatureId: string) => {
    if (!editable) return;
    const collaborator = getValues(`collaborators.${collaboratorIndex}`);
    if (collaborator?.collaboratorType !== 'SIGNER') return;
    setValue(`collaborators.${collaboratorIndex}.signatures`, collaborator.signatures.filter((position) => position.id !== signatureId), { shouldDirty: true });
  }, [editable, getValues, setValue]);

  const draggedSigner = activeDrag && signers.find((signer) => signer.collaboratorIndex === activeDrag.collaboratorIndex);

  return (
    <SignaturePlacementContext.Provider value={{ signers, boxesByPage, activePlacement, isDragging: activeDrag !== null, rejectedId, rejectionNonce, requestedPage, startPlacement, finishPlacement, requestPage, placeAtPoint, deleteBox, recordPageSize }}>
      <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={onDragCancel}>
        {children}
        <DragOverlay dropAnimation={null}>
          {draggedSigner && <div style={draggedSigner.colorStyle.surface} className={cn('rounded-lg border-2 px-3 py-2 text-xs font-semibold shadow-sm', draggedSigner.colorClassName)}>{draggedSigner.label}</div>}
        </DragOverlay>
      </DndContext>
    </SignaturePlacementContext.Provider>
  );
}

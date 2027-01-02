import { useEffect } from 'react';
import { fireEvent, within } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test-utils';
import SignaturePlacementField from './SignaturePlacementField';
import SignaturePlacementPanel from './SignaturePlacementPanel';
import SignaturePlacementProvider from './SignaturePlacementProvider';
import CollaboratorsFieldArray from './CollaboratorsFieldArray';
import type { CreateDocumentSignaturesFormValues } from '../_schemas';

jest.mock('@/lib/pdf-worker', () => ({}));
jest.mock('@/lib/hooks/useCurrentUser', () => ({ useCurrentUser: () => ({ data: undefined }) }));
jest.mock('react-pdf/dist/Page/AnnotationLayer.css', () => ({}));
jest.mock('react-pdf/dist/Page/TextLayer.css', () => ({}));
jest.mock('react-pdf', () => ({
  Document: ({ children, onLoadSuccess }: { children: React.ReactNode; onLoadSuccess: (pdf: unknown) => void }) => {
    useEffect(() => {
      onLoadSuccess({ numPages: 3, getPage: async () => ({ getViewport: () => ({ width: 600, height: 800 }) }) });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return <div>{children}</div>;
  },
  Page: ({ pageNumber }: { pageNumber: number }) => <div>PDF {pageNumber}</div>,
}));

const FILE = new File(['contenido'], 'contrato.pdf', { type: 'application/pdf' });
const rect = { left: 0, top: 0, width: 600, height: 800, right: 600, bottom: 800, x: 0, y: 0, toJSON() {} };

function Harness({ onReady, existing = false, editable = true, showParticipants = false }: { onReady: (getValues: ReturnType<typeof useForm<CreateDocumentSignaturesFormValues>>['getValues']) => void; existing?: boolean; editable?: boolean; showParticipants?: boolean }) {
  const { control, getValues, setValue } = useForm<CreateDocumentSignaturesFormValues>({
    defaultValues: {
      signatureType: 'SIMPLE',
      requiresTwoFactorAuth: true,
      requiresApproval: false,
      includeMeAsSigner: false,
      requiresOrder: false,
      collaborators: [
        { collaboratorType: 'SIGNER', firstName: 'Ana', lastName: 'Gómez', email: 'ana@correo.com', signatures: existing ? [
          { id: 'sig-1', page: 1, xRatio: 0.1, yRatio: 0.1, widthRatio: 0.2, heightRatio: 0.08 },
          { id: 'sig-2', page: 2, xRatio: 0.5, yRatio: 0.5, widthRatio: 0.2, heightRatio: 0.08 },
        ] : [] },
        { collaboratorType: 'WITNESS', firstName: 'Juan', lastName: 'Díaz', email: 'juan@correo.com' },
        { collaboratorType: 'SIGNER', firstName: 'Luis', lastName: 'Pérez', email: 'luis@correo.com', signatures: [] },
      ],
    },
  });
  onReady(getValues);
  return (
    <SignaturePlacementProvider control={control} getValues={getValues} setValue={setValue} editable={editable}>
      {showParticipants && <div data-testid="participants-step"><CollaboratorsFieldArray control={control} /></div>}
      <div data-testid="placement-step">
      {editable && <SignaturePlacementPanel />}
      </div>
      <SignaturePlacementField file={FILE} editable={editable} />
    </SignaturePlacementProvider>
  );
}

async function clickPage(name: string, page: number, x: number, y: number) {
  const target = await screen.findByRole('button', { name: `Ubicar firma de ${name} en página ${page}` });
  target.getBoundingClientRect = () => rect;
  fireEvent.click(target, { clientX: x, clientY: y, detail: 1 });
}

describe('Ubicación guiada de firmas', () => {
  it('selecciona al primer firmante, evita colisiones y avanza al siguiente hasta completar todos', async () => {
    const user = userEvent.setup();
    let getValues!: ReturnType<typeof useForm<CreateDocumentSignaturesFormValues>>['getValues'];
    renderWithProviders(<Harness onReady={(get) => { getValues = get; }} showParticipants />);
    const participants = within(screen.getByTestId('participants-step'));
    const placement = within(screen.getByTestId('placement-step'));
    const anaAvatar = placement.getByText('AG');
    const luisAvatar = placement.getByText('LP');
    expect(anaAvatar.style.backgroundColor).toBe(participants.getByText('AG').style.backgroundColor);
    expect(luisAvatar.style.backgroundColor).toBe(participants.getByText('LP').style.backgroundColor);
    expect(anaAvatar.style.backgroundColor).not.toBe(luisAvatar.style.backgroundColor);
    expect(screen.getByText('0 de 2 firmantes listos')).toBeVisible();
    expect(screen.getByText('Agregando firmas de', { exact: false })).toHaveTextContent('Ana Gómez');
    expect(placement.queryByText('Juan Díaz')).not.toBeInTheDocument();

    const firstPage = await screen.findByRole('button', { name: 'Ubicar firma de Ana Gómez en página 1' });
    firstPage.getBoundingClientRect = () => rect;
    fireEvent.pointerMove(firstPage, { clientX: 1, clientY: 1, pointerType: 'mouse' });
    const ghost = within(firstPage).getByText('Clic para colocar · #1').closest('.border-dashed');
    expect(ghost).toHaveClass('border-dashed');
    expect(ghost).toHaveStyle({ backgroundColor: anaAvatar.style.backgroundColor });
    expect(ghost).toHaveStyle({ left: '0%', top: '0%' });

    await clickPage('Ana Gómez', 1, 150, 180);
    expect(screen.getByText('Firma · #1').closest('.absolute')).toHaveStyle({ backgroundColor: anaAvatar.style.backgroundColor });
    const firstSignature = getValues('collaborators.0.signatures');
    expect(firstSignature).toHaveLength(1);
    expect((firstSignature[0].widthRatio * 600) / (firstSignature[0].heightRatio * 800)).toBeCloseTo(160 / 46.5, 6);
    expect(screen.getByText('1 de 2 firmantes listos')).toBeVisible();
    await clickPage('Ana Gómez', 3, 150, 180);
    expect(getValues('collaborators.0.signatures')).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Listo' }));
    expect(screen.getByText('Agregando firmas de', { exact: false })).toHaveTextContent('Luis Pérez');

    await clickPage('Luis Pérez', 1, 150, 180);
    expect(getValues('collaborators.2.signatures')).toHaveLength(0);
    expect(screen.getByRole('alert')).toHaveTextContent('Espacio ocupado');
    await clickPage('Luis Pérez', 2, 150, 180);
    expect(getValues('collaborators.2.signatures')[0].page).toBe(2);
    expect(screen.getByText('2 de 2 firmantes listos')).toBeVisible();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('button', { name: /en página/ })).not.toBeInTheDocument();
    const confirmation = screen.getByText('Todas las firmas están ubicadas.').closest('[role="status"]');
    expect(confirmation).toBeVisible();
    expect(confirmation).toHaveTextContent('Todas las firmas están ubicadas. Puedes agregar más o continuar con la revisión.');
    expect(confirmation).toHaveClass('w-full', 'bg-green-50');
  });

  it('agrega múltiples firmas del mismo firmante en distintas páginas hasta pulsar Listo o Esc', async () => {
    const user = userEvent.setup();
    let getValues!: ReturnType<typeof useForm<CreateDocumentSignaturesFormValues>>['getValues'];
    renderWithProviders(<Harness onReady={(get) => { getValues = get; }} existing />);
    await user.click(screen.getByRole('button', { name: 'Agregar otra firma de Ana Gómez' }));
    expect(screen.getByText('Agregando firmas de', { exact: false })).toHaveTextContent('Ana Gómez');
    expect(screen.getByText('Esc').tagName).toBe('KBD');
    expect(screen.getByRole('button', { name: 'Listo' })).toBeVisible();
    await clickPage('Ana Gómez', 1, 450, 450);
    await clickPage('Ana Gómez', 3, 250, 250);
    expect(getValues('collaborators.0.signatures')).toHaveLength(4);
    expect(screen.getByRole('button', { name: 'Terminar de agregar firmas de Ana Gómez' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Terminar de agregar firmas de Ana Gómez' }));
    expect(screen.getByText('1 de 2 firmantes listos')).toBeVisible();
    await clickPage('Luis Pérez', 2, 100, 100);
    expect(screen.getByText('2 de 2 firmantes listos')).toBeVisible();
    const pageCaption = screen.getByText('Página 2 de 3').parentElement!;
    expect(within(pageCaption).getByText('2 firmas')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Agregar otra firma de Ana Gómez' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('button', { name: /en página/ })).not.toBeInTheDocument();
    expect(getValues('collaborators.0.signatures')).toHaveLength(4);
  });

  it('conserva las demás posiciones al eliminar una firma y permite cancelar y retomar la colocación', async () => {
    const user = userEvent.setup();
    let getValues!: ReturnType<typeof useForm<CreateDocumentSignaturesFormValues>>['getValues'];
    renderWithProviders(<Harness onReady={(get) => { getValues = get; }} existing />);
    await screen.findByRole('button', { name: 'Ubicar firma de Luis Pérez en página 1' });
    await user.click(screen.getAllByRole('button', { name: 'Eliminar firma' })[0]);
    expect(getValues('collaborators.0.signatures').map((signature) => signature.id)).toEqual(['sig-2']);
    await user.click(screen.getByRole('button', { name: 'Terminar de agregar firmas de Luis Pérez' }));
    await user.click(screen.getByRole('button', { name: 'Ubicar firma de Luis Pérez' }));
    expect(screen.getByRole('button', { name: 'Ubicar firma de Luis Pérez en página 1' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Listo' }));
    expect(screen.queryByRole('button', { name: /en página/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ubicar firma de Luis Pérez' }));
    await clickPage('Luis Pérez', 1, 300, 300);
    expect(screen.getByText('2 de 2 firmantes listos')).toBeVisible();
  });

  it('mantiene el encabezado, la navegación de páginas y el zoom en el visor de solo lectura', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Harness onReady={() => {}} existing editable={false} />);
    await screen.findByText('Página 1 de 3');
    expect(screen.getByText('contrato.pdf')).toBeVisible();
    expect(screen.getByText('Firma · #2')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Eliminar firma' })).not.toBeInTheDocument();
    const page = screen.getByRole('textbox', { name: 'Página actual' });
    expect(page).toHaveValue('1');
    await user.click(screen.getByRole('button', { name: 'Última página' }));
    expect(page).toHaveValue('3');
    await user.click(page);
    await user.clear(page);
    await user.type(page, '2{Enter}');
    expect(page).toHaveValue('2');
    await user.click(screen.getByRole('button', { name: 'Acercar' }));
    expect(screen.getByText('125%')).toBeVisible();
  });
});

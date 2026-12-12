import { useForm } from 'react-hook-form';
import { DndContext } from '@dnd-kit/core';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test-utils';
import SignaturePlacementField from './SignaturePlacementField';
import SignerChipsBar from './SignerChipsBar';
import type { CreateDocumentSignaturesFormValues } from '../_schemas';

// Evita depender de react-pdf/canvas (no disponibles en jsdom) — ver
// resolveSignatureDrop.spec.ts para la lógica de arrastre, que no necesita simular gestos.
// Este stub sigue renderizando las cajas reales calculadas por SignaturePlacementField (label,
// botón de eliminar) para poder probar el flujo de borrado end-to-end sin necesitar el PDF real.
jest.mock('./SignaturePlacementPdfPreview', () => ({
  __esModule: true,
  default: ({
    boxesByPage,
    onDeleteBox,
  }: {
    boxesByPage: Map<
      number,
      { id: string; collaboratorIndex: number; label: string }[]
    >;
    onDeleteBox: (collaboratorIndex: number, signatureId: string) => void;
  }) => (
    <div>
      {Array.from(boxesByPage.values())
        .flat()
        .map((box) => (
          <div key={box.id}>
            <span>{box.label}</span>
            <button onClick={() => onDeleteBox(box.collaboratorIndex, box.id)}>
              Eliminar {box.label}
            </button>
          </div>
        ))}
    </div>
  ),
}));

const FILE = new File(['contenido'], 'contrato.pdf', {
  type: 'application/pdf',
});

function Harness({
  onReady,
  highlightedSigner = null,
}: {
  onReady: (helpers: {
    getValues: ReturnType<
      typeof useForm<CreateDocumentSignaturesFormValues>
    >['getValues'];
  }) => void;
  highlightedSigner?: number | null;
}) {
  const { control, getValues, setValue } =
    useForm<CreateDocumentSignaturesFormValues>({
      defaultValues: {
        signatureType: 'SIMPLE',
        requiresTwoFactorAuth: true,
        requiresApproval: false,
        includeMeAsSigner: false,
        requiresOrder: false,
        collaborators: [
          {
            collaboratorType: 'SIGNER',
            firstName: 'Ana',
            lastName: 'Gómez',
            email: 'ana@correo.com',
            signatures: [
              { id: 'sig-1', page: 1, xRatio: 0.1, yRatio: 0.1, widthRatio: 0.2, heightRatio: 0.08 },
              { id: 'sig-2', page: 2, xRatio: 0.5, yRatio: 0.5, widthRatio: 0.2, heightRatio: 0.08 },
            ],
          },
        ],
      },
    });

  onReady({ getValues });

  return (
    <SignaturePlacementField
      file={FILE}
      control={control}
      getValues={getValues}
      setValue={setValue}
      highlightedSigner={highlightedSigner}
    />
  );
}

describe('SignaturePlacementField', () => {
  it('resalta solo el firmante elegido', () => {
    renderWithProviders(
      <DndContext>
        <SignerChipsBar
          signers={[
            { collaboratorIndex: 0, label: 'Ana', colorClassName: '', placedCount: 0 },
            { collaboratorIndex: 1, label: 'Luis', colorClassName: '', placedCount: 0 },
          ]}
          rejectedId={null}
          rejectionNonce={0}
          highlightedSigner={1}
        />
      </DndContext>,
    );
    expect(screen.getByRole('button', { name: 'Ana' })).not.toHaveClass('ring-4');
    expect(screen.getByRole('button', { name: 'Luis' })).toHaveClass('ring-4');
  });

  it('resalta los nombres de los firmantes cuando se solicita', () => {
    renderWithProviders(<Harness onReady={() => {}} highlightedSigner={0} />);
    const chip = screen.getAllByRole('button', { name: /ana gómez/i })
      .find((element) => element.getAttribute('aria-roledescription') === 'draggable');
    expect(chip).toHaveClass('ring-4');
  });

  it('muestra una caja por cada posición ya colocada, con el nombre del firmante capitalizado', () => {
    renderWithProviders(<Harness onReady={() => {}} />);

    expect(screen.getAllByText('Ana Gómez')).toHaveLength(3);
  });

  it('muestra el chip del firmante con el nombre capitalizado y un ícono de pluma', () => {
    renderWithProviders(<Harness onReady={() => {}} />);

    const chip = screen
      .getAllByRole('button', { name: /ana gómez/i })
      .find((element) => element.getAttribute('aria-roledescription') === 'draggable');
    expect(chip).toBeDefined();
    expect(chip).toHaveTextContent('Ana Gómez');
    expect(chip?.querySelector('svg')).toBeInTheDocument();
  });

  it('Escenario 6: al eliminar una caja específica, solo se remueve esa entrada — las demás firmas del firmante se conservan', async () => {
    const user = userEvent.setup();
    let getValues!: ReturnType<
      typeof useForm<CreateDocumentSignaturesFormValues>
    >['getValues'];
    renderWithProviders(<Harness onReady={(helpers) => (getValues = helpers.getValues)} />);

    const deleteButtons = screen.getAllByRole('button', { name: /eliminar/i });
    expect(deleteButtons).toHaveLength(2);
    await user.click(deleteButtons[0]);

    const signatures = getValues('collaborators.0.signatures');
    expect(signatures).toHaveLength(1);
    expect(signatures[0].id).toBe('sig-2');
  });

  it('sin firmantes, la barra de chips muestra un mensaje explicativo en vez de quedar vacía', () => {
    function EmptyHarness() {
      const { control, getValues, setValue } =
        useForm<CreateDocumentSignaturesFormValues>({
          defaultValues: {
            requiresApproval: false,
            requiresTwoFactorAuth: true,
            includeMeAsSigner: false,
            requiresOrder: false,
            collaborators: [],
          },
        });
      return (
        <SignaturePlacementField
          file={FILE}
          control={control}
          getValues={getValues}
          setValue={setValue}
        />
      );
    }

    renderWithProviders(<EmptyHarness />);

    expect(
      screen.getByText(/agrega firmantes para poder ubicar su firma/i),
    ).toBeInTheDocument();
  });
});

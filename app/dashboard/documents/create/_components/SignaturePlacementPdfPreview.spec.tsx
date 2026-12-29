import { renderWithProviders, screen } from '@/test-utils';
import SignaturePlacementPdfPreview from './SignaturePlacementPdfPreview';
import type { useSignaturePlacement } from './SignaturePlacementProvider';

const mockViewer = jest.fn();
jest.mock('@/components/pdf/PdfDocumentViewer', () => ({
  __esModule: true,
  default: (props: Record<string, unknown>) => {
    mockViewer(props);
    const renderPage = props.renderPage as (args: unknown) => React.ReactNode;
    return <div>{renderPage({ pageNumber: 1, pageCount: 1, size: { width: 600, height: 800 }, pageWidth: 500, scrollRootRef: { current: null } })}</div>;
  },
}));
jest.mock('./SignaturePageDropZone', () => ({
  __esModule: true,
  default: ({ editable }: { editable: boolean }) => <div data-testid="drop-zone">{editable ? 'editable' : 'lectura'}</div>,
}));

test('usa la barra común del visor y conserva la zona editable de firmas', () => {
  const placement = {
    signers: [], boxesByPage: new Map(), activePlacement: null, isDragging: false,
    rejectedId: null, rejectionNonce: 0, requestedPage: null,
    finishPlacement: jest.fn(), placeAtPoint: jest.fn(), deleteBox: jest.fn(), recordPageSize: jest.fn(),
  } as unknown as ReturnType<typeof useSignaturePlacement>;
  const file = new File(['pdf'], 'documento.pdf', { type: 'application/pdf' });
  renderWithProviders(<SignaturePlacementPdfPreview file={file} placement={placement} />);
  expect(mockViewer).toHaveBeenLastCalledWith(expect.objectContaining({ file }));
  expect(mockViewer.mock.lastCall?.[0].renderToolbar).toBeUndefined();
  expect(screen.getByTestId('drop-zone')).toHaveTextContent('editable');
});

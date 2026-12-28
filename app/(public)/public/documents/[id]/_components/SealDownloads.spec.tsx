import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test-utils';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { downloadBase64Evidence } from '../_utils/download-base64-evidence';
import { SealDownloads } from './SealDownloads';

jest.mock('../_utils/download-base64-evidence');

it('ofrece los archivos disponibles en el menú y descarga la constancia seleccionada', async () => {
  const user = userEvent.setup();
  renderWithProviders(<DropdownMenu><DropdownMenuTrigger render={<Button />}>Más archivos</DropdownMenuTrigger><DropdownMenuContent><SealDownloads documentId="doc-1" downloads={{ nom151: true, timestamp: false, canonical: false }} sealEvidence={{ integrityFileBase64: 'YQ==', timestampFileBase64: null }} menu /></DropdownMenuContent></DropdownMenu>);
  screen.getByRole('button', { name: 'Más archivos' }).focus();
  await user.keyboard('{ArrowDown}');
  expect(screen.getByRole('menuitem', { name: 'Sello de tiempo' })).toHaveAttribute('aria-disabled', 'true');
  await user.click(screen.getByRole('menuitem', { name: 'Constancia NOM-151' }));
  expect(downloadBase64Evidence).toHaveBeenCalledWith('YQ==', 'nom151-doc-1.der');
});

import { render, screen } from '@testing-library/react';
import { SignatureType } from '@/lib/enums/document';
import { SignerEvidenceCard } from './SignerEvidenceCard';

it('muestra la captura biométrica como firma electrónica en Base64', () => {
  render(<SignerEvidenceCard signer={{
    id: 'c-1', name: 'Ana', signatureType: SignatureType.BIOMETRIC,
    signatureTypeLabel: 'Firma biométrica', legalBacking: '', ipAddress: '',
    signedAt: null, electronicSignature: 'Y2FwdHVyYQ==',
    otpCode: null, certificateSerialNumber: null,
  }} />);
  expect(screen.getByText('Firma electrónica')).toBeInTheDocument();
  expect(screen.getByText('Y2FwdHVyYQ==')).toBeInTheDocument();
  expect(screen.queryByText('Número de serie del certificado')).not.toBeInTheDocument();
});

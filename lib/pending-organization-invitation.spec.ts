import { clearPendingOrganizationInvitation, getPendingOrganizationInvitation, invitationFromReturnTo, invitationPath, setPendingOrganizationInvitation } from './pending-organization-invitation';

beforeEach(() => sessionStorage.clear());

it('conserva la invitación durante el acceso y la limpia al terminar', () => {
  const token = invitationFromReturnTo('?returnTo=%2Fjoin%3Ftoken%3Dabc%2526def');
  expect(token).toBe('abc&def');
  setPendingOrganizationInvitation(token!);
  expect(invitationPath(getPendingOrganizationInvitation()!)).toBe('/join?token=abc%26def');
  clearPendingOrganizationInvitation();
  expect(getPendingOrganizationInvitation()).toBeNull();
});

it('no toma rutas externas o distintas de la invitación', () => {
  expect(invitationFromReturnTo('?returnTo=https%3A%2F%2Fevil.example%2Fjoin%3Ftoken%3Dx')).toBeNull();
  expect(invitationFromReturnTo('?returnTo=%2Fjoin-other%3Ftoken%3Dx')).toBeNull();
});

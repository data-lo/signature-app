const KEY = 'pending_organization_invitation';

export function setPendingOrganizationInvitation(token: string): void {
  try { sessionStorage.setItem(KEY, token); } catch { /* Storage can be unavailable. */ }
}

export function getPendingOrganizationInvitation(): string | null {
  try { return sessionStorage.getItem(KEY) || null; } catch { return null; }
}

export function clearPendingOrganizationInvitation(): void {
  try { sessionStorage.removeItem(KEY); } catch { /* Nothing to clear. */ }
}

export function invitationPath(token: string): string {
  return `/join?${new URLSearchParams({ token }).toString()}`;
}

export function invitationFromReturnTo(search: string): string | null {
  const returnTo = new URLSearchParams(search).get('returnTo');
  if (!returnTo || !returnTo.startsWith('/join?')) return null;
  const url = new URL(returnTo, 'http://localhost');
  return url.pathname === '/join' ? url.searchParams.get('token') : null;
}

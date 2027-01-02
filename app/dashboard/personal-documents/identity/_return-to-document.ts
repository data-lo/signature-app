/** Solo acepta un detalle de documento interno; nunca URLs ni otras rutas. */
export function getReturnDocumentPath(search: string): string | null {
  const path = new URLSearchParams(search).get('returnTo');
  return path && /^\/dashboard\/documents\/(?!create$)[a-zA-Z0-9-]+$/.test(path) ? path : null;
}

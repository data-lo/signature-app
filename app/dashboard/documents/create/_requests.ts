import apiClient from '@/lib/axios';
import {
  DOCUMENT_UPLOAD_PATH,
  measureDocumentUpload,
  toSignatureMode,
} from '@/lib/observability/upload-metrics';
import type { CreateDocumentSignaturesRequest } from './_interfaces/create-document-signatures-request.interface';
import type {
  CreatedDocumentSignatures,
  CreateDocumentSignaturesResponse,
} from './_interfaces/create-document-signatures-response.interface';

/**
 * Envía el documento a firma en una sola llamada multipart.
 *
 * El archivo va como binario y el resto de la configuración como JSON serializado dentro de
 * campos de texto (así lo espera `DocumentSignaturesController`).
 *
 * Informa el avance de la subida con `onUploadProgress`: con documentos de varios MB la subida
 * tarda lo suficiente como para que un botón que sólo dice "Enviando…" parezca colgado.
 *
 * Se mide con `measureDocumentUpload`: una sola señal al terminar (duración, rango de tamaño,
 * resultado y categoría del fallo), sin datos del archivo ni de los firmantes. No cambia la
 * petición, su resultado, sus errores ni el avance que ve el usuario.
 *
 * @param request - Archivo, configuración, colaboradores y, opcionalmente, el callback de avance.
 * @returns El documento creado con sus firmas.
 *
 * @throws {AxiosError} Si la petición falla: sin respuesta (conexión), por tiempo o con el error
 * del backend (ver `getUploadErrorMessage`).
 *
 * @example
 * ```ts
 * const created = await createDocumentSignaturesRequest({
 *   file, documentData, collaborators, requiresDifferentSignatures: 'SIMPLE',
 *   onUploadProgress: (percent) => setProgress(percent),
 * });
 * ```
 */
export async function createDocumentSignaturesRequest({
  file,
  documentData,
  collaborators,
  requiresDifferentSignatures,
  onUploadProgress,
}: CreateDocumentSignaturesRequest): Promise<CreatedDocumentSignatures> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('documentData', JSON.stringify(documentData));
  formData.append('collaborators', JSON.stringify(collaborators));
  formData.append('requiresDifferentSignatures', requiresDifferentSignatures);

  const { data } = await measureDocumentUpload(
    {
      fileSizeBytes: file.size,
      hasCollaborators: collaborators.length > 0,
      signatureMode: toSignatureMode(documentData.signatureType),
    },
    () =>
      apiClient.post<CreateDocumentSignaturesResponse>(
        DOCUMENT_UPLOAD_PATH,
        formData,
        {
          onUploadProgress: onUploadProgress
            ? ({ loaded, total }) => {
                // `total` falta cuando el navegador no conoce el tamaño del cuerpo: sin él no hay
                // porcentaje honesto y se deja el que se informó último.
                if (total)
                  onUploadProgress(
                    Math.min(100, Math.round((loaded / total) * 100)),
                  );
              }
            : undefined,
        },
      ),
  );

  return data.data;
}

/**
 * Un usuario que puede aprobar documentos en la organización activa, tal como lo publica
 * `GET /api/v1/documents/approvers`. Sólo trae lo necesario para elegirlo: nada de RFC, rol ni
 * permisos.
 */
export interface DocumentApprover {
  /** Lo que se manda en `documentData.reviewerUserId`. */
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
}

/**
 * Aprobadores elegibles de la organización activa (la del `X-Account-Id` que agrega `apiClient`).
 *
 * Reemplaza a `GET /organizations/:id/members` para este selector: aquél exige `MEMBER.READ`, así
 * que quien sólo podía crear documentos recibía 403 al marcar "Requiere aprobación". Éste pide el
 * mismo permiso que crear el documento.
 *
 * @returns Los aprobadores, por antigüedad en la organización.
 *
 * @throws {AxiosError} 403 si el rol no tiene `DOCUMENT.CREATE`; 400 desde una cuenta personal.
 *
 * @example
 * ```ts
 * const approvers = await getDocumentApproversRequest();
 * ```
 */
export async function getDocumentApproversRequest(): Promise<
  DocumentApprover[]
> {
  const { data } = await apiClient.get<{
    success: boolean;
    message: string;
    data: DocumentApprover[];
  }>('/api/v1/documents/approvers');

  return data.data;
}

/**
 * Un contacto del Directorio de la cuenta activa, tal como lo publica
 * `GET /api/v1/directory-contacts`.
 */
export interface DirectoryContact {
  id: string;
  firstName: string;
  lastName: string;
  /** Normalizado por el backend (recortado y en minúsculas). */
  email: string;
  /**
   * Usuario de la plataforma vinculado; es lo que viaja como `linkedUserId` al elegirlo como
   * colaborador. `null` si el contacto es externo: entonces se agrega como captura manual.
   */
  linkedUserId: string | null;
}

/**
 * Busca contactos del Directorio de la cuenta activa (la del `X-Account-Id` que agrega
 * `apiClient`) por fragmento del nombre, los apellidos, el nombre completo o el correo, sin
 * distinguir mayúsculas.
 *
 * Usa `search`; el backend todavía acepta `email` como alias obsoleto, pero un backend anterior a
 * este contrato sólo entiende `email` y responde 400 a `search`: el backend se despliega primero.
 *
 * @param search - Fragmento del nombre o del correo; el backend lo exige no vacío.
 * @returns Los contactos vigentes que coinciden (hasta 25), por apellido y nombre.
 *
 * @throws {AxiosError} 400 si el fragmento está vacío; 403 si la cuenta activa no es del usuario.
 *
 * @example
 * ```ts
 * const contacts = await searchDirectoryContactsRequest('ana garcía');
 * ```
 */
export async function searchDirectoryContactsRequest(
  search: string,
): Promise<DirectoryContact[]> {
  const { data } = await apiClient.get<{
    success: boolean;
    message: string;
    data: DirectoryContact[];
  }>('/api/v1/directory-contacts', { params: { search } });

  return data.data;
}

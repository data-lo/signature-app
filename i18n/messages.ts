/**
 * Árbol de mensajes de cada idioma, armado con un archivo JSON por namespace.
 *
 * ARCHIVO GENERADO por la lista de `messages/es/*.json`: al agregar un namespace nuevo hay que
 * importarlo aquí en los dos idiomas (ver `docs/i18n.md`). El tipo `Messages` sale del español,
 * que es la referencia: `global.d.ts` lo registra para que TypeScript rechace claves que no
 * existen.
 */
import type { AppLocale } from './config';

import esAuth from '@/messages/es/auth.json';
import esBilling from '@/messages/es/billing.json';
import esCommon from '@/messages/es/common.json';
import esDirectory from '@/messages/es/directory.json';
import esDocumentCreate from '@/messages/es/documentCreate.json';
import esDocumentDetail from '@/messages/es/documentDetail.json';
import esDocuments from '@/messages/es/documents.json';
import esIdentity from '@/messages/es/identity.json';
import esMembers from '@/messages/es/members.json';
import esNavigation from '@/messages/es/navigation.json';
import esOrganization from '@/messages/es/organization.json';
import esPermissions from '@/messages/es/permissions.json';
import esPersonalDocuments from '@/messages/es/personalDocuments.json';
import esPlans from '@/messages/es/plans.json';
import esPublicDocument from '@/messages/es/publicDocument.json';
import esPublicSigning from '@/messages/es/publicSigning.json';
import esSignatureCapture from '@/messages/es/signatureCapture.json';
import esSigning from '@/messages/es/signing.json';
import esSubscriptions from '@/messages/es/subscriptions.json';
import esVerification from '@/messages/es/verification.json';
import enAuth from '@/messages/en/auth.json';
import enBilling from '@/messages/en/billing.json';
import enCommon from '@/messages/en/common.json';
import enDirectory from '@/messages/en/directory.json';
import enDocumentCreate from '@/messages/en/documentCreate.json';
import enDocumentDetail from '@/messages/en/documentDetail.json';
import enDocuments from '@/messages/en/documents.json';
import enIdentity from '@/messages/en/identity.json';
import enMembers from '@/messages/en/members.json';
import enNavigation from '@/messages/en/navigation.json';
import enOrganization from '@/messages/en/organization.json';
import enPermissions from '@/messages/en/permissions.json';
import enPersonalDocuments from '@/messages/en/personalDocuments.json';
import enPlans from '@/messages/en/plans.json';
import enPublicDocument from '@/messages/en/publicDocument.json';
import enPublicSigning from '@/messages/en/publicSigning.json';
import enSignatureCapture from '@/messages/en/signatureCapture.json';
import enSigning from '@/messages/en/signing.json';
import enSubscriptions from '@/messages/en/subscriptions.json';
import enVerification from '@/messages/en/verification.json';

const es = {
  auth: esAuth,
  billing: esBilling,
  common: esCommon,
  directory: esDirectory,
  documentCreate: esDocumentCreate,
  documentDetail: esDocumentDetail,
  documents: esDocuments,
  identity: esIdentity,
  members: esMembers,
  navigation: esNavigation,
  organization: esOrganization,
  permissions: esPermissions,
  personalDocuments: esPersonalDocuments,
  plans: esPlans,
  publicDocument: esPublicDocument,
  publicSigning: esPublicSigning,
  signatureCapture: esSignatureCapture,
  signing: esSigning,
  subscriptions: esSubscriptions,
  verification: esVerification,
};

const en = {
  auth: enAuth,
  billing: enBilling,
  common: enCommon,
  directory: enDirectory,
  documentCreate: enDocumentCreate,
  documentDetail: enDocumentDetail,
  documents: enDocuments,
  identity: enIdentity,
  members: enMembers,
  navigation: enNavigation,
  organization: enOrganization,
  permissions: enPermissions,
  personalDocuments: enPersonalDocuments,
  plans: enPlans,
  publicDocument: enPublicDocument,
  publicSigning: enPublicSigning,
  signatureCapture: enSignatureCapture,
  signing: enSigning,
  subscriptions: enSubscriptions,
  verification: enVerification,
};

/** Mensajes del idioma de referencia; su forma es el tipo de todos los demás. */
export type Messages = typeof es;

/** Mensajes de cada idioma soportado. */
export const MESSAGES: Record<AppLocale, Messages> = { es, en };

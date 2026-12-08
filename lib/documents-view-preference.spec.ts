import { DocumentView } from '@/lib/enums/document';
import {
  clearDocumentsViewPreferences,
  documentsViewStorageKey,
  isPersistableDocumentView,
  readDocumentsViewPreference,
  writeDocumentsViewPreference,
} from './documents-view-preference';

describe('preferencia de vista de Documentos', () => {
  beforeEach(() => window.localStorage.clear());

  it('guarda sólo la pestaña, bajo una clave por cuenta', () => {
    writeDocumentsViewPreference('acc-1', DocumentView.Completed);

    expect(documentsViewStorageKey('acc-1')).toBe('documents-view:acc-1');
    expect(window.localStorage.getItem('documents-view:acc-1')).toBe(
      '{"filter":"completed"}',
    );
    expect(readDocumentsViewPreference('acc-1')).toBe(DocumentView.Completed);
  });

  it('mantiene separada la preferencia de cada cuenta', () => {
    writeDocumentsViewPreference('acc-1', DocumentView.Completed);
    writeDocumentsViewPreference('acc-2', DocumentView.Pending);

    expect(readDocumentsViewPreference('acc-1')).toBe(DocumentView.Completed);
    expect(readDocumentsViewPreference('acc-2')).toBe(DocumentView.Pending);
    expect(readDocumentsViewPreference('acc-3')).toBeNull();
  });

  it('sólo recuerda las pestañas de la bandeja', () => {
    expect(isPersistableDocumentView('requires_my_signature')).toBe(true);
    expect(isPersistableDocumentView('created_by_me')).toBe(false);
    expect(isPersistableDocumentView('in_progress')).toBe(false);

    writeDocumentsViewPreference('acc-1', DocumentView.CreatedByMe);
    expect(window.localStorage.getItem('documents-view:acc-1')).toBeNull();
  });

  it.each([
    ['JSON roto', '{roto'],
    ['otra forma', '"completed"'],
    ['vista desconocida', '{"filter":"inventada"}'],
  ])('con %s no hay preferencia', (_label, raw) => {
    window.localStorage.setItem('documents-view:acc-1', raw);
    expect(readDocumentsViewPreference('acc-1')).toBeNull();
  });

  it('al limpiar borra las vistas de todas las cuentas y nada más', () => {
    writeDocumentsViewPreference('acc-1', DocumentView.Completed);
    writeDocumentsViewPreference('acc-2', DocumentView.Pending);
    window.localStorage.setItem('documents-table-columns:user-1', '[]');

    clearDocumentsViewPreferences();

    expect(readDocumentsViewPreference('acc-1')).toBeNull();
    expect(readDocumentsViewPreference('acc-2')).toBeNull();
    expect(window.localStorage.getItem('documents-table-columns:user-1')).toBe(
      '[]',
    );
  });
});

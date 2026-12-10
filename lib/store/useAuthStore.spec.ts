import { useAuthStore } from './useAuthStore';
import { buildBillingAccess } from '@/lib/api/billing.fixtures';
import {
  derivePersonalConfigured,
  hasVerifiedIdentity,
  isSigningCredentialConfigured,
} from './auth.slice';
import { SigningCredentialStatus } from '@/lib/enums/identity';
import type { CurrentUser } from '@/lib/api/auth';
import type { AccountData } from '@/lib/api/accounts';

function buildProfile(overrides: Partial<CurrentUser> = {}): CurrentUser {
  return {
    id: 'user-1',
    firstName: 'Juan',
    lastName: 'Pérez',
    email: 'juan@empresa.com',
    roles: ['signer'],
    nationalId: 'PELJ850101HDFRNN08',
    phoneNumber: null,
    secondaryEmail: null,
    taxId: null,
    signatureId: null,
    signingCredentialStatus:
      SigningCredentialStatus.IdentityVerificationRequired,
    ...overrides,
  };
}

function buildAccount(overrides: Partial<AccountData> = {}): AccountData {
  return {
    id: 'account-1',
    type: 'ORGANIZATION',
    createdAt: '2026-01-01T00:00:00.000Z',
    organizationId: 'org-1',
    organizationDetail: {
      name: 'Acme Corp S.A. de C.V.',
      displayName: 'Acme',
      indexDocuments: true,
    },
    roleId: 'admin-role-1',
    isActive: true,
    ...overrides,
  };
}

const RESET_STATE = {
  authToken: null,
  user: null,
  accountsList: [],
  activeAccount: null,
  billingByAccountId: {},
};

describe('derivePersonalConfigured', () => {
  it('es false si el usuario es null', () => {
    expect(derivePersonalConfigured(null)).toBe(false);
  });

  it('es false si falta el teléfono o el correo secundario', () => {
    expect(
      derivePersonalConfigured(
        buildProfile({ phoneNumber: null, secondaryEmail: 'a@a.com' }),
      ),
    ).toBe(false);
    expect(
      derivePersonalConfigured(
        buildProfile({ phoneNumber: '5512345678', secondaryEmail: null }),
      ),
    ).toBe(false);
  });

  it('es true si ambos campos están presentes', () => {
    expect(
      derivePersonalConfigured(
        buildProfile({ phoneNumber: '5512345678', secondaryEmail: 'a@a.com' }),
      ),
    ).toBe(true);
  });
});

/**
 * Sustituye a `deriveSignatureConfigured`, que respondía "¿tiene rúbrica subida?" mirando
 * `signatureId`. Esa pregunta no alcanzaba: no dice nada sobre si la identidad quedó validada,
 * así que daba `true` para usuarios a los que el backend igual les rechazaba la firma.
 */
describe('isSigningCredentialConfigured', () => {
  it('solo es true en CONFIGURED', () => {
    expect(
      isSigningCredentialConfigured(SigningCredentialStatus.Configured),
    ).toBe(true);
  });

  it.each([
    SigningCredentialStatus.IdentityVerificationRequired,
    SigningCredentialStatus.IdentityVerificationPending,
    SigningCredentialStatus.IdentityVerificationInProgress,
    SigningCredentialStatus.IdentityVerificationInReview,
    SigningCredentialStatus.IdentityVerificationRetryRequired,
    SigningCredentialStatus.IdentityVerificationFailed,
    SigningCredentialStatus.IdentityVerificationMaxAttemptsExceeded,
    SigningCredentialStatus.SignaturePending,
  ])('es false en %s', (status) => {
    expect(isSigningCredentialConfigured(status)).toBe(false);
  });

  /** Sin perfil hidratado no se afirma que falte nada: sólo que todavía no está configurada. */
  it('es false si todavia no se conoce el estado', () => {
    expect(isSigningCredentialConfigured(undefined)).toBe(false);
  });
});

describe('hasVerifiedIdentity', () => {
  it.each([
    SigningCredentialStatus.SignaturePending,
    SigningCredentialStatus.Configured,
  ])('es true en %s: la identidad ya está aprobada', (status) => {
    expect(hasVerifiedIdentity(status)).toBe(true);
  });

  it.each([
    SigningCredentialStatus.IdentityVerificationRequired,
    SigningCredentialStatus.IdentityVerificationPending,
    SigningCredentialStatus.IdentityVerificationInProgress,
    SigningCredentialStatus.IdentityVerificationInReview,
    SigningCredentialStatus.IdentityVerificationRetryRequired,
    SigningCredentialStatus.IdentityVerificationFailed,
    SigningCredentialStatus.IdentityVerificationMaxAttemptsExceeded,
  ])('es false en %s', (status) => {
    expect(hasVerifiedIdentity(status)).toBe(false);
  });

  it('es false si todavía no se conoce el estado', () => {
    expect(hasVerifiedIdentity(undefined)).toBe(false);
  });
});

describe('useAuthStore', () => {
  beforeEach(() => {
    localStorage.clear();
    useAuthStore.setState(RESET_STATE);
  });

  describe('setAuth', () => {
    it('guarda el token y mapea el perfil, incluida la credencial de firma', () => {
      const profile = buildProfile({
        phoneNumber: '5512345678',
        secondaryEmail: 'secundario@correo.com',
        signatureId: 'sig-1',
        signingCredentialStatus: SigningCredentialStatus.Configured,
      });

      useAuthStore.getState().setAuth('jwt-token', profile);

      const { authToken, user } = useAuthStore.getState();
      expect(authToken).toBe('jwt-token');
      expect(user).toEqual({
        id: 'user-1',
        email: 'juan@empresa.com',
        identificationNumber: 'PELJ850101HDFRNN08',
        name: 'Juan',
        lastName: 'Pérez',
        signingCredentialStatus: SigningCredentialStatus.Configured,
        personalConfigured: true,
      });
    });

    /**
     * El estado de la credencial se copia tal cual: el store no lo deriva de `signatureId` ni de
     * ninguna otra cosa, porque quien lo calcula es el backend.
     */
    it('no deduce la credencial a partir de signatureId', () => {
      useAuthStore
        .getState()
        .setAuth('jwt-token', buildProfile({ signatureId: 'sig-1' }));

      expect(useAuthStore.getState().user?.signingCredentialStatus).toBe(
        SigningCredentialStatus.IdentityVerificationRequired,
      );
    });

    it('calcula personalConfigured en false cuando faltan datos de contacto', () => {
      useAuthStore.getState().setAuth('jwt-token', buildProfile());

      expect(useAuthStore.getState().user?.personalConfigured).toBe(false);
    });
  });

  describe('setPersonalConfigured', () => {
    beforeEach(() => {
      useAuthStore.getState().setAuth('jwt-token', buildProfile());
    });

    it('marca los datos de contacto sin tocar la credencial de firma', () => {
      useAuthStore.getState().setPersonalConfigured(true);

      expect(useAuthStore.getState().user?.personalConfigured).toBe(true);
      expect(useAuthStore.getState().user?.signingCredentialStatus).toBe(
        SigningCredentialStatus.IdentityVerificationRequired,
      );
    });
  });

  describe('setAccountsList / addAccount', () => {
    it('normaliza el catálogo crudo del backend al shape del store', () => {
      useAuthStore.getState().setAccountsList([
        buildAccount({ id: 'org-1', type: 'ORGANIZATION' }),
        buildAccount({
          id: 'personal-1',
          type: 'PERSONAL',
          organizationId: null,
          organizationDetail: null,
        }),
      ]);

      expect(useAuthStore.getState().accountsList).toEqual([
        {
          id: 'org-1',
          accountType: 'ORGANIZATION',
          organizationId: 'org-1',
          organizationName: 'Acme Corp S.A. de C.V.',
          organizationDisplayName: 'Acme',
          organizationIndexDocuments: true,
          roleId: 'admin-role-1',
          status: 'ACTIVE',
        },
        {
          id: 'personal-1',
          accountType: 'PERSONAL',
          organizationId: null,
          organizationName: null,
          organizationDisplayName: null,
          organizationIndexDocuments: null,
          roleId: 'admin-role-1',
          status: 'ACTIVE',
        },
      ]);
    });

    /**
     * El catálogo viaja cacheado en Redis, así que una entrada escrita antes de que existiera la
     * columna llega sin `displayName`. Cae a la razón social —lo que el selector rotulaba hasta
     * ahora— en vez de quedarse en `null` y dejar la organización sin nombre.
     */
    it('cae a la razón social cuando el backend no manda el nombre de visualización', () => {
      useAuthStore.getState().setAccountsList([
        buildAccount({
          id: 'org-1',
          organizationDetail: { name: 'Acme Corp S.A. de C.V.' },
        }),
      ]);

      const [organization] = useAuthStore.getState().accountsList;
      expect(organization.organizationDisplayName).toBe(
        'Acme Corp S.A. de C.V.',
      );
    });

    /**
     * Igual que `displayName`: una entrada cacheada antes del campo llega sin `indexDocuments`.
     * Queda en `null` —"no se sabe"— y no en `false`, que apagaría la búsqueda por un dato viejo.
     */
    it('deja indexDocuments en null cuando el backend no lo manda', () => {
      useAuthStore.getState().setAccountsList([
        buildAccount({
          id: 'org-1',
          organizationDetail: {
            name: 'Acme Corp S.A. de C.V.',
            displayName: 'Acme',
          },
        }),
      ]);

      const [organization] = useAuthStore.getState().accountsList;
      expect(organization.organizationIndexDocuments).toBeNull();
    });

    it('setOrganizationIndexDocuments cambia sólo las cuentas de esa organización', () => {
      useAuthStore
        .getState()
        .setAccountsList([
          buildAccount({ id: 'account-1', organizationId: 'org-1' }),
          buildAccount({ id: 'account-2', organizationId: 'org-2' }),
        ]);

      useAuthStore.getState().setOrganizationIndexDocuments('org-1', false);

      const [changed, untouched] = useAuthStore.getState().accountsList;
      expect(changed.organizationIndexDocuments).toBe(false);
      expect(untouched.organizationIndexDocuments).toBe(true);
    });

    it('mapea roleId=null y status=INACTIVE cuando el backend los manda así', () => {
      useAuthStore
        .getState()
        .setAccountsList([
          buildAccount({ id: 'org-1', type: 'ORGANIZATION', roleId: null }),
          buildAccount({ id: 'org-2', type: 'ORGANIZATION', isActive: false }),
        ]);

      const [withoutRole, revoked] = useAuthStore.getState().accountsList;
      expect(withoutRole.roleId).toBeNull();
      expect(withoutRole.status).toBe('ACTIVE');
      expect(revoked.roleId).toBe('admin-role-1');
      expect(revoked.status).toBe('INACTIVE');
    });

    it('addAccount agrega una cuenta nueva sin descartar las existentes', () => {
      useAuthStore
        .getState()
        .setAccountsList([
          buildAccount({
            id: 'personal-1',
            type: 'PERSONAL',
            organizationId: null,
          }),
        ]);

      useAuthStore.getState().addAccount(buildAccount({ id: 'org-2' }));

      expect(useAuthStore.getState().accountsList).toHaveLength(2);
      expect(useAuthStore.getState().accountsList[1].id).toBe('org-2');
    });
  });

  describe('setActiveAccount', () => {
    it('sobreescribe activeAccount quedándose solo con id/accountType/organizationId/roleId', () => {
      useAuthStore.getState().setActiveAccount({
        id: 'org-1',
        accountType: 'ORGANIZATION',
        organizationId: 'org-1',
        organizationName: 'Acme Corp S.A. de C.V.',
        roleId: null,
        status: 'ACTIVE',
      });

      expect(useAuthStore.getState().activeAccount).toEqual({
        id: 'org-1',
        accountType: 'ORGANIZATION',
        organizationId: 'org-1',
        roleId: null,
      });
    });

    /**
     * La cuenta activa dejó de persistirse: vive en una cookie `HttpOnly` que sólo el servidor lee
     * y escribe, y aquí queda como espejo en memoria de lo que resolvió el layout (ver
     * `ActiveAccountBridge`). Persistirla de nuevo crearía una segunda verdad, editable desde el
     * navegador, que sobreviviría al cambio de cuenta y al cierre de sesión.
     */
    it('NO persiste activeAccount en localStorage', () => {
      useAuthStore.getState().setActiveAccount({
        id: 'personal-1',
        accountType: 'PERSONAL',
        organizationId: null,
        roleId: null,
      });

      const persisted = JSON.parse(localStorage.getItem('auth-storage')!);
      expect(persisted.state).toEqual({});
      expect(useAuthStore.getState().activeAccount?.id).toBe('personal-1');
    });

    it('clearActiveAccount deja el contexto sin cuenta', () => {
      useAuthStore.getState().setActiveAccount({
        id: 'personal-1',
        accountType: 'PERSONAL',
        organizationId: null,
        roleId: null,
      });

      useAuthStore.getState().clearActiveAccount();

      expect(useAuthStore.getState().activeAccount).toBeNull();
    });
  });

  describe('billingByAccountId', () => {
    const PERSONAL = buildBillingAccess({
      billingProfileId: 'perfil-1',
      currentPlanType: 'plus',
    });
    const ORGANIZACION = buildBillingAccess({
      billingProfileId: 'perfil-org',
      currentPlanType: 'premium',
      actions: { customBranding: true },
    });

    /**
     * Un usuario tiene varias cuentas a la vez y cada una su propio plan, su propio saldo y sus
     * propios beneficios: guardarlo indexado es lo que permite cambiar de cuenta sin perder lo
     * ya consultado de la anterior.
     */
    it('guarda el estado de cada cuenta por separado', () => {
      useAuthStore.getState().setBillingAccess('account-1', PERSONAL);
      useAuthStore.getState().setBillingAccess('account-org', ORGANIZACION);

      expect(useAuthStore.getState().billingByAccountId).toEqual({
        'account-1': PERSONAL,
        'account-org': ORGANIZACION,
      });
    });

    it('sobrescribe la entrada de una cuenta sin tocar las demás', () => {
      useAuthStore
        .getState()
        .setBillingAccess(
          'account-1',
          buildBillingAccess({ hasActiveSubscription: false, status: 'FREE' }),
        );
      useAuthStore.getState().setBillingAccess('account-org', ORGANIZACION);

      // El webhook activó el perfil personal: sólo cambia esa entrada.
      useAuthStore.getState().setBillingAccess('account-1', PERSONAL);

      expect(useAuthStore.getState().billingByAccountId['account-1']).toEqual(
        PERSONAL,
      );
      expect(useAuthStore.getState().billingByAccountId['account-org']).toEqual(
        ORGANIZACION,
      );
    });
  });

  describe('logout', () => {
    it('resetea token, user, accountsList, activeAccount y el estado de facturación', () => {
      useAuthStore.getState().setAuth('jwt-token', buildProfile());
      useAuthStore.getState().setAccountsList([buildAccount()]);
      useAuthStore.getState().setActiveAccount({
        id: 'account-1',
        accountType: 'ORGANIZATION',
        organizationId: 'account-1',
        roleId: null,
      });
      useAuthStore
        .getState()
        .setBillingAccess('account-1', buildBillingAccess());

      useAuthStore.getState().logout();

      expect(useAuthStore.getState()).toMatchObject(RESET_STATE);
    });

    /** Historia "Recordar la vista seleccionada en Documentos": la pestaña dura la sesión. */
    it('borra las vistas de Documentos recordadas durante la sesión', () => {
      window.localStorage.setItem('documents-view:account-1', '{"filter":"completed"}');
      window.localStorage.setItem('documents-view:account-2', '{"filter":"pending"}');

      useAuthStore.getState().logout();

      expect(window.localStorage.getItem('documents-view:account-1')).toBeNull();
      expect(window.localStorage.getItem('documents-view:account-2')).toBeNull();
    });
  });
});

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  AUTH_ROUTES,
  buildLoginPath,
  resolvePostLoginDestination,
} from '@/lib/auth-redirect';

// Punto de entrada de los enlaces de correo para firmar (ver historia "Notificación por Email
// para Firma Simple y Vinculación de Cuenta"). NO puede pasar por el guard de sesión: el
// destinatario abre el correo casi siempre sin sesión iniciada, y si el middleware lo manda a
// /login antes de renderizar la página, `setPendingSignatureContext` nunca corre y se pierde
// para siempre qué documento venía a firmar (termina en el dashboard de documentos tras el
// login). La propia página decide a dónde va: a /login si no hay token — guardando antes el
// contexto, que /login consume para devolverlo al documento — o directo al documento si ya hay
// sesión. Tampoco va en AUTH_ROUTES, porque ahí un usuario con sesión sería desviado al
// dashboard y se saltaría la vinculación del colaborador.
//
// `/signature-capture` es el destino del QR de captura de firma y está aquí por la misma razón:
// se abre casi siempre en un celular sin sesión iniciada, y si el middleware redirige antes de
// renderizar, el `?token=…` se pierde y el QR —que es de un solo uso— queda gastado sin haberse
// canjeado. La página guarda el token y decide: a /login si no hay sesión, o directo al canvas si
// la hay. Que no pase por el guard NO la deja abierta: canjear el token exige sesión y el backend
// comprueba que quien reclama sea el mismo usuario que generó la captura.
//
// `/verify` es la consulta pública de verificación por archivo (XML de auditoría o PDF final): la
// abre cualquiera, con o sin cuenta, y no lee nada de la sesión.
const PUBLIC_ROUTES = ['/access-document', '/signature-capture', '/verify'];

// Prefijos de rutas sin sesión. `/sign/:token` es la pantalla de firma por invitación individual:
// el firmante la abre desde su correo sin cuenta o sin sesión, y el token es lo único que la
// autoriza (lo valida el backend). Si el middleware la mandara a /login, el `returnTo` llevaría el
// token a la URL del login.
const PUBLIC_ROUTE_PREFIXES = ['/sign/'];

// El dashboard vivía en la raíz (/home, /documents, /organization, /personal-documents, /plans)
// antes de moverlo bajo /dashboard. Cualquier link/bookmark viejo a una de estas rutas se
// redirige permanentemente (308) a su equivalente bajo /dashboard — la protección de auth no se
// duplica aquí, corre de nuevo normalmente en la request de destino tras el redirect.
const LEGACY_DASHBOARD_PREFIXES = [
  '/home',
  '/documents',
  '/organization',
  '/personal-documents',
  '/plans',
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get('token')?.value;

  const legacyPrefix = LEGACY_DASHBOARD_PREFIXES.find(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  if (legacyPrefix) {
    const url = request.nextUrl.clone();
    url.pathname = `/dashboard${pathname}`;
    return NextResponse.redirect(url, 308);
  }

  if (
    PUBLIC_ROUTES.includes(pathname) ||
    PUBLIC_ROUTE_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  ) {
    return NextResponse.next();
  }

  if (AUTH_ROUTES.includes(pathname)) {
    // La confirmación de invitación comparte la pantalla de acceso y exige sesión.
    if (pathname === '/login' && request.nextUrl.searchParams.has('invitation')) {
      if (token) return NextResponse.next();
      const invitation = request.nextUrl.searchParams.get('invitation') ?? '';
      return NextResponse.redirect(new URL(buildLoginPath(`/join?${new URLSearchParams({ token: invitation }).toString()}`), request.url));
    }
    if (token) {
      // Con sesión no hay nada que hacer en el login: a la ruta que esperaba (`?returnTo=`) o al
      // dashboard de documentos.
      return NextResponse.redirect(
        new URL(
          resolvePostLoginDestination(request.nextUrl.search),
          request.url,
        ),
      );
    }
    return NextResponse.next();
  }

  if (!token) {
    // Se recuerda la ruta pedida (con su query) para volver a ella tras iniciar sesión. Cubre
    // también la sesión expirada: la cookie vence junto con el JWT, así que llega aquí sin token.
    return NextResponse.redirect(
      new URL(
        buildLoginPath(`${pathname}${request.nextUrl.search}`),
        request.url,
      ),
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Historia "Visualización pública de documentos firmados mediante MinIO": /public/* no debe
    // pasar por este middleware en absoluto (ni el chequeo de token, ni ninguna redirección) —
    // se excluye del matcher, igual que api/_next/estáticos, en vez de agregar un `if` dentro de
    // la función, para que quede claro que esta ruta nunca depende de sesión.
    '/((?!api|_next/static|_next/image|favicon.ico|public/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};

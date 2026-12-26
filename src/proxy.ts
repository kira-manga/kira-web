import { NextResponse, type NextRequest } from 'next/server';

import {
  buildContentSecurityPolicy,
  generateNonce,
  NONCE_HEADER,
  resolvePublicApiOrigin,
  shouldUpgradeInsecureRequests,
} from '@/lib/csp';
import { LOCALE_HEADER, localeFromPathname } from '@/lib/locale';

export function proxy(request: NextRequest) {
  const nonce = generateNonce();
  const locale = localeFromPathname(request.nextUrl.pathname);
  const publicApiOrigin = resolvePublicApiOrigin();
  const upgradeInsecureRequests = shouldUpgradeInsecureRequests(publicApiOrigin);
  const contentSecurityPolicy = buildContentSecurityPolicy({
    nonce,
    publicApiOrigin,
    upgradeInsecureRequests,
    isDevelopment: process.env.NODE_ENV === 'development',
  });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(NONCE_HEADER, nonce);
  requestHeaders.set(LOCALE_HEADER, locale);
  requestHeaders.set('Content-Security-Policy', contentSecurityPolicy);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  response.headers.set('Content-Security-Policy', contentSecurityPolicy);

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|assets/|\\.well-known/|whatsnew/|kira-release\\.json|robots\\.txt|sitemap\\.xml|manifest\\.webmanifest|icon\\.svg|opengraph-image|favicon\\.ico).*)',
  ],
};

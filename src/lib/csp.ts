const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);

export const NONCE_HEADER = 'x-nonce';
export const NONCE_PATTERN = /^[A-Za-z0-9+/=]{22,24}$/;

export function parseNonceHeader(value: string | null): string | undefined {
  if (typeof value !== 'string') return undefined;
  return NONCE_PATTERN.test(value) ? value : undefined;
}

export function resolvePublicApiOrigin(
  rawUrl: string | undefined = process.env['NEXT_PUBLIC_KIRA_API_URL'] ?? process.env.NEXT_PUBLIC_KIRA_API_URL,
  isProduction: boolean = process.env['KIRA_WEB_PRODUCTION'] === 'true',
): string {
  const raw = rawUrl || 'http://localhost:8080';
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error('NEXT_PUBLIC_KIRA_API_URL must be an absolute URL');
  }
  if (
    (parsed.protocol !== 'http:' && parsed.protocol !== 'https:')
    || parsed.username
    || parsed.password
    || parsed.search
    || parsed.hash
    || parsed.pathname !== '/'
  ) {
    throw new Error('NEXT_PUBLIC_KIRA_API_URL must be an http/https origin without credentials, path, query, or hash');
  }
  if (isProduction && parsed.protocol !== 'https:' && !LOOPBACK_HOSTS.has(parsed.hostname)) {
    throw new Error('NEXT_PUBLIC_KIRA_API_URL must use https in production');
  }
  return parsed.origin;
}

export function shouldUpgradeInsecureRequests(
  publicApiOrigin: string,
  isProduction: boolean = process.env['KIRA_WEB_PRODUCTION'] === 'true',
): boolean {
  return isProduction || publicApiOrigin.startsWith('https:');
}

export function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

export function buildContentSecurityPolicy({
  nonce,
  publicApiOrigin,
  upgradeInsecureRequests,
  isDevelopment = false,
}: {
  nonce: string;
  publicApiOrigin: string;
  upgradeInsecureRequests: boolean;
  isDevelopment?: boolean;
}): string {
  const scriptDirectives = [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    ...(isDevelopment ? ["'unsafe-eval'"] : []),
  ];

  return [
    "default-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    `script-src ${scriptDirectives.join(' ')}`,
    `img-src 'self' data: ${publicApiOrigin}`,
    "connect-src 'self'",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    ...(upgradeInsecureRequests ? ['upgrade-insecure-requests'] : []),
  ].join('; ');
}

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);

const publicApiOrigin = (() => {
  const raw = process.env.NEXT_PUBLIC_KIRA_API_URL ?? 'http://localhost:8080';
  let parsed;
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
  if (
    process.env.KIRA_WEB_PRODUCTION === 'true'
    && parsed.protocol !== 'https:'
    && !LOOPBACK_HOSTS.has(parsed.hostname)
  ) {
    throw new Error('NEXT_PUBLIC_KIRA_API_URL must use https in production');
  }
  return parsed.origin;
})();

const upgradeInsecureRequests =
  process.env.KIRA_WEB_PRODUCTION === 'true' || publicApiOrigin.startsWith('https:');

// Static asset fallback CSP for non-HTML paths excluded from src/proxy.ts.
// HTML routes receive a per-request nonce-based Content-Security-Policy from src/proxy.ts.
const staticAssetCsp = [
  "default-src 'none'",
  "style-src 'unsafe-inline'",
  "img-src 'self' data:",
  "object-src 'none'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
  "form-action 'none'",
  ...(upgradeInsecureRequests ? ['upgrade-insecure-requests'] : []),
].join('; ');

const securityHeaders = [
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
  ...(upgradeInsecureRequests
    ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }]
    : []),
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  trailingSlash: true,
  poweredByHeader: false,
  reactStrictMode: true,
  typedRoutes: true,
  images: { unoptimized: true },
  async redirects() {
    return [
      {
        source: '/video/help_video.mp4',
        destination: '/tutorials/',
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      {
        source: '/robots.txt',
        headers: [
          { key: 'Content-Security-Policy', value: staticAssetCsp },
        ],
      },
      {
        source: '/sitemap.xml',
        headers: [
          { key: 'Content-Security-Policy', value: staticAssetCsp },
        ],
      },
      {
        source: '/manifest.webmanifest',
        headers: [
          { key: 'Content-Security-Policy', value: staticAssetCsp },
        ],
      },
      {
        source: '/kira-release.json',
        headers: [
          { key: 'Cache-Control', value: 'no-store' },
          { key: 'Content-Security-Policy', value: staticAssetCsp },
        ],
      },
      {
        source: '/assets/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' },
          { key: 'Content-Security-Policy', value: staticAssetCsp },
        ],
      },
      {
        source: '/opengraph-image',
        headers: [
          { key: 'Cross-Origin-Resource-Policy', value: 'cross-origin' },
          { key: 'Cache-Control', value: 'public, max-age=86400' },
          { key: 'Content-Security-Policy', value: staticAssetCsp },
        ],
      },
      {
        source: '/icon.svg',
        headers: [
          { key: 'Cross-Origin-Resource-Policy', value: 'cross-origin' },
          { key: 'Content-Security-Policy', value: staticAssetCsp },
        ],
      },
      {
        source: '/.well-known/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=3600, must-revalidate' },
          { key: 'Content-Security-Policy', value: staticAssetCsp },
        ],
      },
      {
        source: '/.well-known/assetlinks.json',
        headers: [{ key: 'Content-Type', value: 'application/json; charset=utf-8' }],
      },
      {
        source: '/.well-known/apple-app-site-association',
        headers: [{ key: 'Content-Type', value: 'application/json; charset=utf-8' }],
      },
      {
        source: '/whatsnew/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=300, must-revalidate' },
          { key: 'Content-Security-Policy', value: staticAssetCsp },
        ],
      },
    ];
  },
};

export default nextConfig;

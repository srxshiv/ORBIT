import type { NextConfig } from 'next';

// Where this server reaches the API. The browser never sees this address:
// it calls /api/* on the web origin and Next.js forwards the request.
const API_INTERNAL_URL = process.env.API_INTERNAL_URL ?? 'http://localhost:4000';

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The shared contracts package is plain ESM built by tsc.
  transpilePackages: ['@orbit/contracts'],
  // Keep the development badge away from the sidebar's account block.
  devIndicators: { position: 'bottom-right' },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  /**
   * Same-origin API (docs/decisions/ADR-002). Both ORBIT's API (/api/v1/*) and
   * Better Auth (/api/auth/*) are served by the NestJS process. Forwarding them
   * from the web origin means no CORS and a first-party session cookie.
   */
  /**
   * Baseline security headers for every response from the web origin.
   * A content security policy is not set yet: Next.js needs per-request nonces
   * for its inline scripts, which is tracked in docs/progress/KNOWN-ISSUES.md.
   */
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_INTERNAL_URL}/api/:path*` }];
  },
};

export default nextConfig;

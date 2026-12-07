import { networkInterfaces, type NetworkInterfaceInfo } from 'node:os';
import type { NextConfig } from 'next';

// The dev server can be opened from a phone on the same Wi-Fi (http://<this computer>:5186).
// Next.js blocks its development files for other hosts unless they are listed here.
const lanHosts = Object.values(networkInterfaces())
  .flat()
  .filter(
    (address): address is NetworkInterfaceInfo =>
      address !== undefined && address.family === 'IPv4' && !address.internal,
  )
  .map((address) => address.address);

// Sent with every response. No script rules in the CSP: Next.js inlines its own scripts, and the
// app renders no user HTML. These close the rest: framing (clickjacking), MIME sniffing, leaked
// paths in the Referer, plugins, and forms posting elsewhere.
const securityHeaders = [
  {
    key: 'Content-Security-Policy',
    value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=(), payment=()' },
];

const nextConfig: NextConfig = {
  allowedDevOrigins: ['localhost', '127.0.0.1', ...lanHosts],
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  // Next.js writes an AGENTS.md on `next dev` otherwise. The repository keeps its own docs.
  agentRules: false,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;

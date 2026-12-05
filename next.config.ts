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

const nextConfig: NextConfig = {
  allowedDevOrigins: ['localhost', '127.0.0.1', ...lanHosts],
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

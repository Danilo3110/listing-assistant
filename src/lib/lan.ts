import { networkInterfaces } from 'node:os';

/**
 * This computer's addresses on the local network, e.g. ["192.168.1.20"]. In development the app
 * can be opened from a phone on the same Wi-Fi, and the sign-in has to trust those addresses.
 */
export function lanAddresses() {
  return Object.values(networkInterfaces())
    .flat()
    .filter((address) => address && address.family === 'IPv4' && !address.internal)
    .map((address) => address!.address)
    .filter((address) => !address.startsWith('169.254.'));
}

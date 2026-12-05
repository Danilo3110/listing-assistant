import { networkInterfaces, type NetworkInterfaceInfo } from 'node:os';

/** This machine's LAN IPv4 addresses, e.g. ["192.168.1.20"], without link-local ones. */
export function lanAddresses() {
  return Object.values(networkInterfaces())
    .flat()
    .filter(
      (address): address is NetworkInterfaceInfo =>
        address !== undefined && address.family === 'IPv4' && !address.internal,
    )
    .map((address) => address.address)
    .filter((address) => !address.startsWith('169.254.'));
}

import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';

function list(
  ranges: ReadonlyArray<readonly [string, number]>,
  type: 'ipv4' | 'ipv6',
  into = new BlockList(),
) {
  for (const [network, prefix] of ranges) {
    into.addSubnet(network, prefix, type);
  }
  return into;
}

/** IPv4 ranges that are not public unicast. */
const reservedV4 = list(
  [
    ['0.0.0.0', 8],
    ['10.0.0.0', 8],
    ['100.64.0.0', 10],
    ['127.0.0.0', 8],
    ['169.254.0.0', 16],
    ['172.16.0.0', 12],
    ['192.0.0.0', 24],
    ['192.0.2.0', 24],
    ['192.88.99.0', 24],
    ['192.168.0.0', 16],
    ['198.18.0.0', 15],
    ['198.51.100.0', 24],
    ['203.0.113.0', 24],
    ['224.0.0.0', 4],
    ['240.0.0.0', 4],
  ],
  'ipv4',
);

/** For IPv6, only global unicast is accepted, minus tunnels and examples. */
const globalV6 = list([['2000::', 3]], 'ipv6');
const reservedV6 = list(
  [
    ['2001::', 32],
    ['2001:db8::', 32],
    ['2002::', 16],
  ],
  'ipv6',
);

export function isPublicAddress(address: string): boolean {
  switch (isIP(address)) {
    case 4:
      return !reservedV4.check(address, 'ipv4');
    case 6:
      return (
        globalV6.check(address, 'ipv6') && !reservedV6.check(address, 'ipv6')
      );
    default:
      return false;
  }
}

/**
 * Rejects non-web URLs and non-public addresses (SSRF). It does not cover DNS
 * rebinding: also restrict the crawler's network access in production.
 */
export async function assertPublicUrl(rawUrl: string): Promise<void> {
  const url = new URL(rawUrl);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }

  const host = url.hostname.replace(/^\[|\]$/g, '');
  const addresses = isIP(host)
    ? [{ address: host }]
    : await lookup(host, { all: true });

  if (!addresses.every(({ address }) => isPublicAddress(address))) {
    throw new Error(`Refused non-public address for ${url.hostname}`);
  }
}

/** The admin key must not cross the network in clear text. */
export function assertSafeApiUrl(apiUrl: string, hasKey: boolean): void {
  const { protocol, hostname } = new URL(apiUrl);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(hostname);
  if (hasKey && protocol !== 'https:' && !local) {
    throw new Error('API_URL must use HTTPS to send ADMIN_API_KEY');
  }
}

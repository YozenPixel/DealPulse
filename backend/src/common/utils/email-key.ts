/**
 * Canonical form of an address, so aliases of one mailbox share its quotas:
 * "+tag" suffixes are dropped, as are dots for Gmail.
 */
export function emailKey(email: string): string {
  const [rawLocal, rawDomain = ''] = email.trim().toLowerCase().split('@');
  const domain = rawDomain === 'googlemail.com' ? 'gmail.com' : rawDomain;
  let local = rawLocal.split('+')[0] || rawLocal;
  if (domain === 'gmail.com') local = local.replace(/\./g, '');
  return `${local}@${domain}`;
}

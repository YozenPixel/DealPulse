/** Removes control and invisible formatting characters from external text. */
export function stripControlChars(value: string): string {
  return value.replace(/[\p{Cc}\p{Cf}]+/gu, ' ').trim();
}

/** External names must not bring clickable links into our e-mails. */
export function removeLinks(value: string): string {
  return value.replace(/\b(?:https?:\/\/|www\.)\S+/gi, '[lien retiré]');
}

/** `john.doe@example.com` -> `j***@example.com`, for logs. */
export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  return domain ? `${local.charAt(0)}***@${domain}` : '***';
}

/** Hides anything that looks like an address, URL-encoded or not. */
export function redactEmails(text: string): string {
  return text.replace(
    /[^\s/?&=:"'<>(),;]+(?:@|%40)[\p{L}\p{N}.-]+\.\p{L}{2,}/giu,
    '***',
  );
}

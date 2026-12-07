const OTHER_CURRENCY = /[$£¥₹₩₽]|\b(USD|GBP|CHF|JPY|CNY|CAD|AUD)\b/i;

/** The API compares prices as euros: a visibly different currency is refused. */
export function assertEuro(text: string): void {
  if (OTHER_CURRENCY.test(text)) {
    throw new Error(`Not a price in euros: "${text}"`);
  }
}

/**
 * Parses a displayed price such as "1 299,99 €", "1.299,99" or "$1,299.99".
 * Throws instead of guessing 0, which would trigger false price alerts.
 */
export function parsePrice(text: string): number {
  const match = text.replace(/\s/g, '').match(/\d[\d.,']*/);
  if (!match) throw new Error(`No price found in "${text}"`);

  const raw = match[0].replace(/'/g, '').replace(/[.,]+$/, '');
  // A final separator followed by 1 or 2 digits is the decimal separator
  const decimals = raw.match(/[.,](\d{1,2})$/);
  const integerPart = decimals ? raw.slice(0, -decimals[0].length) : raw;
  const value = Number(
    integerPart.replace(/[.,]/g, '') + (decimals ? `.${decimals[1]}` : ''),
  );

  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`Invalid price "${text}"`);
  }
  return value;
}

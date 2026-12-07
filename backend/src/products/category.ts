export const DEFAULT_CATEGORY = 'General';

/** Used when a new product comes without a category: "laptops-X" → "Laptops". */
export function categoryFromSku(sku: string): string {
  const segment = sku.split('-')[0]?.trim();
  if (!segment) return DEFAULT_CATEGORY;
  return segment.charAt(0).toUpperCase() + segment.slice(1).toLowerCase();
}

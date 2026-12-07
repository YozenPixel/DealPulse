import type {
  AlertResponse,
  CreateAlertPayload,
  Product,
} from '@dealpulse/contracts';
import { API_BASE_URL } from '@/lib/api-config';

/** Rejects when the server did not record the alert. */
export async function createPriceAlert(
  payload: CreateAlertPayload,
): Promise<AlertResponse> {
  const response = await fetch(`${API_BASE_URL}/alerts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Alert request failed (${response.status})`);
  }

  return (await response.json()) as AlertResponse;
}

/** Confirms an alert or unsubscribes, using the token received by e-mail. */
export async function sendAlertAction(
  action: 'confirm' | 'unsubscribe',
  token: string,
): Promise<AlertResponse> {
  const response = await fetch(`${API_BASE_URL}/alerts/${action}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  });

  if (!response.ok) {
    throw new Error(`Request failed (${response.status})`);
  }

  return (await response.json()) as AlertResponse;
}

export type AlertProduct = Pick<Product, 'id' | 'name' | 'price'>;

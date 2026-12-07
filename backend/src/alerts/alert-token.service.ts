import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { PENDING_ALERT_TTL_MS } from '../common/constants';

export type AlertAction = 'confirm' | 'unsubscribe';

/** Signed links sent by e-mail: nobody can forge one for another alert. */
export class AlertTokenService {
  // Without a configured secret (development), links die with the process
  constructor(
    private readonly secret = process.env.ALERT_TOKEN_SECRET ||
      randomBytes(32).toString('hex'),
    private readonly frontendUrl = process.env.FRONTEND_URL ||
      'http://localhost:3000',
  ) {}

  sign(alertId: number, action: AlertAction, now = Date.now()): string {
    // Unsubscribe links never expire
    const expires = action === 'confirm' ? now + PENDING_ALERT_TTL_MS : 0;
    const payload = `${action}.${alertId}.${expires}`;
    return `${payload}.${this.mac(payload)}`;
  }

  /** The alert id, or `null` for a forged, expired or mismatched token. */
  verify(token: string, action: AlertAction): number | null {
    const parts = token.split('.');
    if (parts.length !== 4) return null;
    const [kind, id, expires, signature] = parts;

    const expected = Buffer.from(this.mac(`${kind}.${id}.${expires}`));
    const provided = Buffer.from(signature);
    if (
      expected.length !== provided.length ||
      !timingSafeEqual(expected, provided)
    ) {
      return null;
    }
    if (kind !== action) return null;
    if (Number(expires) !== 0 && Number(expires) < Date.now()) return null;
    return Number(id);
  }

  link(alertId: number, action: AlertAction, issuedAt = Date.now()): string {
    const url = new URL(`/alerts/${action}`, this.frontendUrl);
    url.searchParams.set('token', this.sign(alertId, action, issuedAt));
    return url.toString();
  }

  private mac(payload: string): string {
    return createHmac('sha256', this.secret)
      .update(payload)
      .digest('base64url');
  }
}

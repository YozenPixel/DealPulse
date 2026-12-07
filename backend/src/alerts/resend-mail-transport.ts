import {
  MailTransportError,
  type MailMessage,
  type MailTransport,
} from './mail-transport';

export class ResendMailTransport implements MailTransport {
  constructor(
    private readonly apiKey: string,
    private readonly from: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async send({
    to,
    subject,
    text,
    idempotencyKey,
  }: MailMessage): Promise<{ providerMessageId: string }> {
    try {
      const response = await this.fetchImpl('https://api.resend.com/emails', {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(10_000),
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({ from: this.from, to: [to], subject, text }),
      });
      if (!response.ok) {
        let retryable =
          response.status === 408 ||
          response.status === 429 ||
          response.status >= 500;
        if (response.status === 409) {
          const conflict = (await response.json().catch(() => null)) as {
            name?: unknown;
          } | null;
          retryable = conflict?.name === 'concurrent_idempotent_requests';
        } else {
          await response.body?.cancel().catch(() => undefined);
        }
        throw new MailTransportError(retryable, response.status);
      }
      const result = (await response.json()) as { id?: unknown } | null;
      if (typeof result?.id !== 'string' || !result.id.trim()) {
        throw new MailTransportError(true, response.status);
      }
      return { providerMessageId: result.id };
    } catch (error) {
      if (error instanceof MailTransportError) throw error;
      throw new MailTransportError(true);
    }
  }
}

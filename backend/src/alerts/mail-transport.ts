export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  idempotencyKey: string;
}

export interface MailTransport {
  send(message: MailMessage): Promise<{ providerMessageId: string }>;
}

/** Only safe metadata: no response body, recipient, link, or credential. */
export class MailTransportError extends Error {
  constructor(
    public readonly retryable: boolean,
    public readonly status?: number,
  ) {
    super('Mail provider did not confirm acceptance');
    this.name = 'MailTransportError';
  }
}

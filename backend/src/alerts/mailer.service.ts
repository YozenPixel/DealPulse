import { createLogger } from '../common/logger';
import type { MailTransport } from './mail-transport';
import {
  maskEmail,
  removeLinks,
  stripControlChars,
} from '../common/utils/sanitize';

const safeName = (name: string) => removeLinks(stripControlChars(name));

export interface SendAlertEmailParams {
  idempotencyKey: string;
  email: string;
  productName: string;
  currentPrice: number;
  targetPrice?: number | null;
  currency?: string;
  unsubscribeUrl: string;
}

export interface SendConfirmationParams {
  idempotencyKey: string;
  email: string;
  productName: string;
  confirmUrl: string;
  unsubscribeUrl: string;
}

export interface EmailDispatchResult {
  success: boolean;
  messageId: string;
  recipient: string;
  subject: string;
  timestamp: string;
}

export class MailerService {
  private readonly logger = createLogger('MailerService');

  constructor(private readonly transport?: MailTransport) {}

  async sendPriceAlertEmail(
    params: SendAlertEmailParams,
  ): Promise<EmailDispatchResult> {
    const currency = params.currency ?? 'EUR';
    const formattedPrice = `${params.currentPrice.toFixed(2)} ${currency}`;
    const targetPriceStr = params.targetPrice
      ? ` (Seuil fixé : ${Number(params.targetPrice).toFixed(2)} ${currency})`
      : '';

    const productName = safeName(params.productName);
    const subject = `[DealPulse] Baisse de prix détectée : ${productName} à ${formattedPrice} !`;

    const messageContent = [
      `Bonjour,`,
      ``,
      `Bonne nouvelle ! Le prix de l'article "${productName}" que vous surveillez est désormais de ${formattedPrice}${targetPriceStr}.`,
      ``,
      `Consultez DealPulse dès maintenant pour profiter de cette offre avant rupture de stock ou remontée des prix.`,
      ``,
      `-- L'équipe DealPulse`,
      ``,
      `Ne plus recevoir d'alertes : ${params.unsubscribeUrl}`,
    ].join('\n');

    const { providerMessageId: messageId } = this.transport
      ? await this.transport.send({
          to: params.email,
          subject,
          text: messageContent,
          idempotencyKey: params.idempotencyKey,
        })
      : { providerMessageId: `simulation/${params.idempotencyKey}` };

    // Structured notification log for dev; no address or body in the logs
    this.logger.log({
      type: this.transport ? 'MAIL_ACCEPTED' : 'MAIL_SIMULATED',
      messageId,
      recipient: maskEmail(params.email),
      contentLength: messageContent.length,
    });

    this.logDevelopmentLinks({ désabonnement: params.unsubscribeUrl });

    return {
      success: true,
      messageId,
      recipient: params.email,
      subject,
      timestamp: new Date().toISOString(),
    };
  }

  async sendConfirmationEmail(params: SendConfirmationParams): Promise<void> {
    const subject = `[DealPulse] Confirmez votre alerte : ${safeName(params.productName)}`;
    const text = [
      'Bonjour,',
      '',
      'Pour activer votre alerte DealPulse, confirmez votre demande :',
      params.confirmUrl,
      '',
      'Si vous ne l’avez pas demandée, vous pouvez ignorer ce message.',
      `Ne plus recevoir d’alertes : ${params.unsubscribeUrl}`,
    ].join('\n');
    if (this.transport) {
      await this.transport.send({
        to: params.email,
        subject,
        text,
        idempotencyKey: params.idempotencyKey,
      });
    }
    this.logger.log({
      type: this.transport ? 'CONFIRMATION_ACCEPTED' : 'CONFIRMATION_SIMULATED',
      recipient: maskEmail(params.email),
    });
    this.logDevelopmentLinks({
      confirmation: params.confirmUrl,
      désabonnement: params.unsubscribeUrl,
    });
  }

  /** Only the local simulation prints links for manual testing. */
  private logDevelopmentLinks(links: Record<string, string>) {
    if (this.transport || process.env.NODE_ENV === 'production') return;
    for (const [name, url] of Object.entries(links)) {
      this.logger.log(`[dev] Lien de ${name} : ${url}`);
    }
  }
}

import { createLogger } from '../common/logger';
import {
  maskEmail,
  removeLinks,
  stripControlChars,
} from '../common/utils/sanitize';

const safeName = (name: string) => removeLinks(stripControlChars(name));

export interface SendAlertEmailParams {
  email: string;
  productName: string;
  currentPrice: number;
  targetPrice?: number | null;
  currency?: string;
  unsubscribeUrl: string;
}

export interface SendConfirmationParams {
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

  sendPriceAlertEmail(
    params: SendAlertEmailParams,
  ): Promise<EmailDispatchResult> {
    const currency = params.currency ?? 'EUR';
    const formattedPrice = `${params.currentPrice.toFixed(2)} ${currency}`;
    const targetPriceStr = params.targetPrice
      ? ` (Seuil fixé : ${Number(params.targetPrice).toFixed(2)} ${currency})`
      : '';

    const productName = safeName(params.productName);
    const subject = `[DealPulse] Baisse de prix détectée : ${productName} à ${formattedPrice} !`;
    const messageId = `msg_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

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

    // Structured notification log for dev; no address or body in the logs
    this.logger.log({
      type: 'NOTIFICATION_DISPATCH',
      messageId,
      recipient: maskEmail(params.email),
      subject,
      contentLength: messageContent.length,
    });

    this.logDevelopmentLinks({ désabonnement: params.unsubscribeUrl });

    return Promise.resolve({
      success: true,
      messageId,
      recipient: params.email,
      subject,
      timestamp: new Date().toISOString(),
    });
  }

  sendConfirmationEmail(params: SendConfirmationParams): Promise<void> {
    this.logger.log({
      type: 'CONFIRMATION_DISPATCH',
      recipient: maskEmail(params.email),
      subject: `[DealPulse] Confirmez votre alerte : ${safeName(params.productName)}`,
    });
    this.logDevelopmentLinks({
      confirmation: params.confirmUrl,
      désabonnement: params.unsubscribeUrl,
    });
    return Promise.resolve();
  }

  /** No e-mail is sent yet: outside production, the links are printed. */
  private logDevelopmentLinks(links: Record<string, string>) {
    if (process.env.NODE_ENV === 'production') return;
    for (const [name, url] of Object.entries(links)) {
      this.logger.log(`[dev] Lien de ${name} : ${url}`);
    }
  }
}

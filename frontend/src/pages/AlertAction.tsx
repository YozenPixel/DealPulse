import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Bell, CheckCircle2, MailX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Footer } from '@/components/footer';
import { sendAlertAction } from '@/services/alert-service';
import { useTranslations } from '@/stores/ui-store';

/**
 * Target of the e-mailed links. Nothing happens until the button is pressed,
 * so mail scanners that open links cannot confirm or cancel anything.
 */
export default function AlertAction({
  action,
}: {
  action: 'confirm' | 'unsubscribe';
}) {
  const { t } = useTranslations();
  const [params] = useSearchParams();
  const token = params.get('token');
  const [status, setStatus] = useState<'idle' | 'loading' | 'done'>('idle');
  const [message, setMessage] = useState('');

  const title =
    action === 'confirm'
      ? t.alertAction.confirmTitle
      : t.alertAction.unsubscribeTitle;
  const buttonLabel =
    action === 'confirm'
      ? t.alertAction.confirmButton
      : t.alertAction.unsubscribeButton;

  const handleClick = async () => {
    if (!token) return;
    setStatus('loading');
    try {
      const result = await sendAlertAction(action, token);
      setMessage(result.message);
      setStatus('done');
    } catch {
      setMessage(t.alertAction.invalidLink);
      setStatus('idle');
    }
  };

  return (
    <div className="flex min-h-full flex-col">
      <Helmet>
        <title>{`${title} | DealPulse`}</title>
      </Helmet>
      <div className="mx-auto flex w-full max-w-md flex-1 items-center px-4 py-16">
        <Card className="w-full">
          <CardContent className="p-8 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand)]">
              {status === 'done' ? (
                <CheckCircle2 className="h-6 w-6 text-[var(--deal-drop)]" aria-hidden="true" />
              ) : action === 'confirm' ? (
                <Bell className="h-6 w-6" aria-hidden="true" />
              ) : (
                <MailX className="h-6 w-6" aria-hidden="true" />
              )}
            </div>

            <h1 className="text-xl font-bold text-foreground">{title}</h1>

            {status !== 'done' && (
              <Button
                className="mt-6 w-full"
                onClick={handleClick}
                disabled={!token || status === 'loading'}
              >
                {buttonLabel}
              </Button>
            )}

            <p className="mt-4 text-sm text-zinc-500 dark:text-zinc-400" role="status">
              {token ? message : t.alertAction.incompleteLink}
            </p>

            <Button asChild variant="outline" className="mt-6 w-full">
              <Link to="/">{t.alertAction.backHome}</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
      <Footer />
    </div>
  );
}

import { useId, useState } from 'react';
import { Bell, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { createPriceAlert } from '@/services/alert-service';
import { useTranslations } from '@/stores/ui-store';

export function HeroAlertSignup() {
  const { t } = useTranslations();
  const inputId = useId();
  const feedbackId = useId();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setStatus('loading');

    try {
      const result = await createPriceAlert({
        email,
        productId: 'general',
        productName: 'DealPulse watchlist',
      });
      setStatus('success');
      setMessage(result.message);
      setEmail('');
    } catch {
      setStatus('error');
      setMessage(t.home.heroAlertError);
    }
  };

  return (
    <div className="mt-7 rounded-2xl border border-[var(--border-subtle)] bg-surface-default p-4 shadow-[0_2px_10px_rgba(15,23,42,0.04)] sm:p-5">
      <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200">
        <Bell className="h-3.5 w-3.5 text-[var(--brand)]" aria-hidden="true" />
        <span>{t.home.heroAlertTitle}</span>
      </div>
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
      >
        <label htmlFor={inputId} className="sr-only">
          {t.home.heroAlertTitle}
        </label>
        <input
          id={inputId}
          type="email"
          required
          autoComplete="email"
          placeholder={t.home.heroAlertPlaceholder}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--border-subtle)] bg-surface-muted/50 px-3.5 text-sm text-foreground placeholder:text-zinc-400 focus:border-[var(--brand)] focus:bg-surface-default focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/20 dark:placeholder:text-zinc-500"
          aria-describedby={message ? feedbackId : undefined}
        />
        <Button type="submit" size="lg" disabled={status === 'loading'} className="sm:shrink-0">
          <Bell className="h-4 w-4" aria-hidden="true" />
          {status === 'loading' ? t.home.heroAlertSaving : t.home.heroAlertSubmit}
        </Button>
      </form>
      {message && (
        <p
          id={feedbackId}
          className={`mt-3 flex items-center gap-1.5 text-xs font-medium ${
            status === 'error'
              ? 'text-red-600 dark:text-red-400'
              : 'text-[var(--deal-drop)]'
          }`}
          role="status"
        >
          {status === 'success' && (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{message}</span>
        </p>
      )}
    </div>
  );
}

import { useEffect, useId, useRef, useState } from 'react';
import { Bell, CheckCircle2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { createPriceAlert, type AlertProduct } from '@/services/alert-service';
import { formatPrice } from '@/lib/format';
import { useTranslations } from '@/stores/ui-store';

interface PriceAlertModalProps {
  product: AlertProduct | null;
  open: boolean;
  onClose: () => void;
}

export function PriceAlertModal({ product, open, onClose }: PriceAlertModalProps) {
  const { locale, t } = useTranslations();
  const dialogRef = useRef<HTMLDialogElement>(null);
  // One modal exists per product card: ids must be unique
  const id = useId();
  const titleId = `${id}-title`;
  const emailId = `${id}-email`;
  const priceId = `${id}-price`;
  const [email, setEmail] = useState('');
  const [targetPrice, setTargetPrice] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      dialog.showModal();
      setStatus('idle');
      setMessage('');
      setTargetPrice(product?.price != null ? String(product.price) : '');
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, product]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleCancel = (event: Event) => {
      event.preventDefault();
      onClose();
    };

    dialog.addEventListener('cancel', handleCancel);
    return () => dialog.removeEventListener('cancel', handleCancel);
  }, [onClose]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!product) return;

    setStatus('loading');
    try {
      const result = await createPriceAlert({
        email,
        productId: product.id,
        productName: product.name,
        targetPrice: targetPrice ? Number(targetPrice) : undefined,
      });
      setStatus('success');
      setMessage(result.message);
    } catch {
      setStatus('error');
      setMessage(t.alertModal.errorMessage);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="fixed inset-0 z-[100] m-auto w-[min(100%-2rem,28rem)] rounded-2xl border border-[var(--border-subtle)] bg-surface-default p-0 text-foreground shadow-xl backdrop:bg-black/50 backdrop:backdrop-blur-xs"
    >
      <div className="border-b border-[var(--border-subtle)] px-6 py-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="text-base font-bold text-foreground">
              {t.alertModal.title}
            </h2>
            {product && (
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                {product.name} · {t.alertModal.currentPrice}{' '}
                <span className="font-semibold tabular-nums text-foreground">
                  {product.price === null ? t.detail.noCurrentPrice : formatPrice(product.price, locale)}
                </span>
              </p>
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label={t.alertModal.closeLabel}
            className="h-8 w-8 shrink-0 px-0"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {status === 'success' ? (
        <div className="px-6 py-8 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--deal-drop-soft)] text-[var(--deal-drop)]">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-foreground">
            {t.alertModal.almostThere}
          </p>
          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">{message}</p>
          <Button className="mt-6" onClick={onClose}>
            {t.alertModal.done}
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="px-6 py-6">
          <div className="space-y-4">
            <div>
              <label
                htmlFor={emailId}
                className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                {t.alertModal.emailLabel}
              </label>
              <Input
                id={emailId}
                type="email"
                required
                autoComplete="email"
                placeholder={t.alertModal.emailPlaceholder}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <div>
              <label
                htmlFor={priceId}
                className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                {t.alertModal.targetLabel}
              </label>
              <Input
                id={priceId}
                type="number"
                min="0.01"
                step="0.01"
                placeholder={t.alertModal.targetPlaceholder}
                value={targetPrice}
                onChange={(event) => setTargetPrice(event.target.value)}
              />
            </div>
          </div>

          {status === 'error' && (
            <p className="mt-4 text-xs font-medium text-red-600 dark:text-red-400" role="alert">
              {message}
            </p>
          )}

          <div className="mt-6 flex gap-3">
            <Button type="button" variant="outline" className="flex-1" onClick={onClose}>
              {t.alertModal.cancel}
            </Button>
            <Button type="submit" className="flex-1" disabled={status === 'loading'}>
              <Bell className="h-4 w-4" aria-hidden="true" />
              {status === 'loading' ? t.alertModal.saving : t.alertModal.submit}
            </Button>
          </div>
        </form>
      )}
    </dialog>
  );
}

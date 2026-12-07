import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface FeedbackPanelProps {
  variant: 'error' | 'empty';
  title: string;
  description?: string;
  icon?: LucideIcon;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
  children?: React.ReactNode;
}

export function FeedbackPanel({
  variant,
  title,
  description,
  icon: Icon,
  actionLabel,
  onAction,
  className,
  children,
}: FeedbackPanelProps) {
  const isError = variant === 'error';

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-2xl p-10 text-center',
        isError
          ? 'border border-red-200 bg-red-50/70 dark:border-red-900/60 dark:bg-red-950/30'
          : 'border border-dashed border-[var(--border-subtle)] bg-surface-default',
        className,
      )}
      role={isError ? 'alert' : 'status'}
    >
      {Icon && (
        <div
          className={cn(
            'mb-4 flex h-12 w-12 items-center justify-center rounded-2xl',
            isError
              ? 'bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-400'
              : 'bg-surface-muted text-zinc-400 dark:text-zinc-500',
          )}
        >
          <Icon className="h-6 w-6" aria-hidden="true" />
        </div>
      )}
      <p
        className={cn(
          'text-base font-semibold',
          isError
            ? 'text-red-800 dark:text-red-300'
            : 'text-foreground',
        )}
      >
        {title}
      </p>
      {description && (
        <p
          className={cn(
            'mt-1.5 max-w-md text-sm',
            isError
              ? 'text-red-600 dark:text-red-400'
              : 'text-zinc-500 dark:text-zinc-400',
          )}
        >
          {description}
        </p>
      )}
      {children}
      {actionLabel && onAction && (
        <Button
          variant={isError ? 'destructive' : 'outline'}
          size="sm"
          onClick={onAction}
          className="mt-5"
        >
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums transition-colors',
  {
    variants: {
      variant: {
        default:
          'border-[var(--brand-soft-border)] bg-[var(--brand-soft)] text-[var(--brand)]',
        brand:
          'border-transparent bg-[var(--brand)] text-white',
        secondary:
          'border-[var(--border-subtle)] bg-surface-muted text-zinc-600 dark:text-zinc-300',
        outline:
          'border-[var(--border-subtle)] bg-transparent text-zinc-600 dark:text-zinc-300',
        success:
          'border-emerald-200/80 bg-[var(--deal-drop-soft)] text-[var(--deal-drop)] dark:border-emerald-800/60',
        warning:
          'border-orange-200/80 bg-[var(--deal-rise-soft)] text-[var(--deal-rise)] dark:border-orange-800/60',
        neutral:
          'border-[var(--border-subtle)] bg-surface-muted text-zinc-600 dark:text-zinc-400',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge };

import { Link } from 'react-router-dom';
import { formatMessage } from '@/lib/i18n';
import { useTranslations } from '@/stores/ui-store';

export function Footer() {
  const { t } = useTranslations();

  const footerLinks = [
    { label: t.footer.home, to: '/' },
    { label: t.footer.catalog, to: '/dashboard' },
    { label: t.footer.contact, href: 'mailto:hello@dealpulse.app' },
  ];

  return (
    <footer className="mt-auto border-t border-[var(--border-subtle)] bg-surface-default py-10">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-4 text-center sm:flex-row sm:px-6 sm:text-left lg:px-8">
        <div>
          <p className="text-sm font-bold tracking-tight text-foreground">DealPulse</p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {t.brandTagline}
          </p>
        </div>

        <nav aria-label="Footer">
          <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
            {footerLinks.map((link) => (
              <li key={link.label}>
                {'to' in link && link.to ? (
                  <Link
                    to={link.to}
                    className="rounded-sm text-sm text-zinc-500 transition-colors hover:text-[var(--brand)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] focus-visible:ring-offset-2 dark:text-zinc-400"
                  >
                    {link.label}
                  </Link>
                ) : (
                  <a
                    href={link.href}
                    className="rounded-sm text-sm text-zinc-500 transition-colors hover:text-[var(--brand)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] focus-visible:ring-offset-2 dark:text-zinc-400"
                  >
                    {link.label}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </nav>

        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {formatMessage(t.footer.rights, { year: new Date().getFullYear() })}
        </p>
      </div>
    </footer>
  );
}

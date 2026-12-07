/** Largest identifier accepted (fits a PostgreSQL INTEGER). */
export const MAX_ID = 999_999_999;
export const MIN_PRICE = 0.01;
export const MAX_PRICE = 1_000_000_000;
export const MAX_INGEST_ITEMS = 500;
/** Merchant used when an ingested price names none. */
export const DEFAULT_MERCHANT = 'default';
/** No conversion exists: prices in another currency would be compared as euros. */
export const SUPPORTED_CURRENCIES = ['EUR'];
export const MAX_ACTIVE_ALERTS_PER_EMAIL = 20;
/** Unconfirmed alerts and their confirmation links expire after this delay. */
export const PENDING_ALERT_TTL_MS = 48 * 60 * 60 * 1000;
/** Caps the confirmation e-mails one mailbox can receive. */
export const MAX_CONFIRMATIONS_PER_HOUR = 3;
export const MAX_PRICE_POINTS = 365;
export const ALERTS_PAGE_SIZE = 100;
export const HISTORY_PAGE_SIZE = 50;
/** Notification history older than this is deleted. */
export const NOTIFICATION_RETENTION_MS = 90 * 24 * 60 * 60 * 1000;
/** Shorter history in lists: up to 100 products per page. */
export const MAX_LIST_PRICE_POINTS = 60;
/** How often queued e-mails are sent. */
export const OUTBOX_INTERVAL_MS = 5000;
/** A claimed e-mail is retried after this delay if its sender disappeared. */
export const OUTBOX_LEASE_MS = 5 * 60 * 1000;
export const MAX_EMAIL_ATTEMPTS = 5;

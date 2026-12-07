-- Run after migrations as the object owner, using psql -X -1 -v ON_ERROR_STOP=1.
-- Provision fresh NOLOGIN groups dealpulse_api_public and dealpulse_api_internal first.
-- This file adds grants only. It does not remove pre-existing or inherited rights.

GRANT USAGE ON SCHEMA public TO dealpulse_api_public, dealpulse_api_internal;

-- Shared catalog reads. Only the internal API writes catalog data.
GRANT SELECT ON public."Product", public."Offer", public."PriceHistory"
  TO dealpulse_api_public, dealpulse_api_internal;
GRANT INSERT, UPDATE ON public."Product", public."Offer", public."PriceHistory"
  TO dealpulse_api_internal;
GRANT USAGE ON SEQUENCE public."Product_id_seq", public."Offer_id_seq", public."PriceHistory_id_seq"
  TO dealpulse_api_internal;

-- Both deployments handle confirmations, unsubscribes and outbox delivery.
GRANT SELECT, UPDATE, DELETE ON public."PriceAlert" TO dealpulse_api_public, dealpulse_api_internal;
GRANT INSERT ON public."PriceAlert" TO dealpulse_api_public;
GRANT USAGE ON SEQUENCE public."PriceAlert_id_seq" TO dealpulse_api_public;
GRANT SELECT, INSERT, UPDATE, DELETE ON public."OutboxEmail" TO dealpulse_api_public, dealpulse_api_internal;
GRANT SELECT, INSERT, DELETE ON public."NotificationLog" TO dealpulse_api_public, dealpulse_api_internal;
GRANT USAGE ON SEQUENCE public."OutboxEmail_id_seq", public."NotificationLog_id_seq"
  TO dealpulse_api_public, dealpulse_api_internal;

-- The internal API does not accept signups.
GRANT SELECT, INSERT, UPDATE, DELETE ON public."AlertSignupQuota" TO dealpulse_api_public;
GRANT SELECT, INSERT, UPDATE ON public."MailDispatchBudget" TO dealpulse_api_public, dealpulse_api_internal;
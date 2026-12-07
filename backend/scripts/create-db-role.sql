-- Local development only: transfers ownership to the development role.
-- Production uses a separate migration owner and non-owner runtime roles.
-- Run once, as an administrator, from the project root:
--   psql -U postgres -h localhost -d dealpulse -f backend/scripts/create-db-role.sql
-- psql asks for the new password and never stores it in clear text.
\set ON_ERROR_STOP on
CREATE ROLE dealpulse WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE;
\password dealpulse
ALTER DATABASE dealpulse OWNER TO dealpulse;
ALTER SCHEMA public OWNER TO dealpulse;
REVOKE ALL ON DATABASE dealpulse FROM PUBLIC;
-- Tables already created by an administrator move to the application role
SELECT format('ALTER TABLE public.%I OWNER TO dealpulse', tablename)
FROM pg_tables WHERE schemaname = 'public' \gexec

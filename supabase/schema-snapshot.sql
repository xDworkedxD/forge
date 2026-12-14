-- Forge Supabase schema snapshot (reconstructed from live PostgreSQL catalogs).
-- Snapshot refreshed on 2026-12-15. This is NOT a copy of the original migration files.
-- This file has NOT been executed against the source project.
-- No data rows, Auth users, Vault secrets, or service credentials are included.
-- Supabase-provided roles (anon, authenticated, service_role) and the vault schema
-- are expected to exist in a Supabase project.

BEGIN;

CREATE TABLE IF NOT EXISTS public.forge_config (
  key text NOT NULL,
  value text NOT NULL,
  CONSTRAINT forge_config_pkey PRIMARY KEY (key)
);

CREATE TABLE IF NOT EXISTS public.usage_daily (
  subject text NOT NULL,
  day date NOT NULL,
  tokens integer NOT NULL DEFAULT 0,
  CONSTRAINT usage_daily_pkey PRIMARY KEY (subject, day)
);

CREATE TABLE IF NOT EXISTS public.usage_global (
  day date NOT NULL,
  tokens bigint NOT NULL DEFAULT 0,
  CONSTRAINT usage_global_pkey PRIMARY KEY (day)
);

ALTER TABLE public.forge_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usage_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usage_global ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.forge_config FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.usage_daily FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.usage_global FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.forge_config TO service_role;
GRANT ALL ON TABLE public.usage_daily TO service_role;
GRANT ALL ON TABLE public.usage_global TO service_role;

CREATE OR REPLACE FUNCTION public.forge_cleanup()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  delete from usage_daily
   where day < (now() at time zone 'utc')::date - 14
      or (subject like 'rl:%' and day < (now() at time zone 'utc')::date);
  delete from usage_global where day < (now() at time zone 'utc')::date - 14;
$function$;

CREATE OR REPLACE FUNCTION public.forge_hit(p_subject text, p_max integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare d date := (now() at time zone 'utc')::date; n integer;
begin
  insert into usage_daily (subject, day, tokens) values (p_subject, d, 1)
  on conflict (subject, day) do update set tokens = usage_daily.tokens + 1
  returning tokens into n;
  return n <= p_max;
end $function$;

CREATE OR REPLACE FUNCTION public.forge_reserve(
  p_subject text,
  p_ip text,
  p_limit integer,
  p_ip_limit integer,
  p_global_limit bigint,
  p_reserve integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  d date := (now() at time zone 'utc')::date;
  ipk text := 'ip:' || p_ip;
  u integer;
  i integer;
  g bigint;
BEGIN
  INSERT INTO usage_daily (subject, day, tokens)
  VALUES (p_subject, d, 0)
  ON CONFLICT DO NOTHING;

  INSERT INTO usage_daily (subject, day, tokens)
  VALUES (ipk, d, 0)
  ON CONFLICT DO NOTHING;

  INSERT INTO usage_global (day, tokens)
  VALUES (d, 0)
  ON CONFLICT DO NOTHING;

  SELECT tokens INTO u
  FROM usage_daily
  WHERE subject = p_subject AND day = d
  FOR UPDATE;

  SELECT tokens INTO i
  FROM usage_daily
  WHERE subject = ipk AND day = d
  FOR UPDATE;

  SELECT tokens INTO g
  FROM usage_global
  WHERE day = d
  FOR UPDATE;

  IF p_reserve IS NULL OR p_reserve <= 0 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_reserve', 'used', u, 'limit', p_limit);
  ELSIF g + p_reserve > p_global_limit THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'global', 'used', u, 'limit', p_limit);
  ELSIF i + p_reserve > p_ip_limit THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'ip', 'used', u, 'limit', p_limit);
  ELSIF u + p_reserve > p_limit THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'subject', 'used', u, 'limit', p_limit);
  END IF;

  UPDATE usage_daily
  SET tokens = tokens + p_reserve
  WHERE subject = p_subject AND day = d;

  UPDATE usage_daily
  SET tokens = tokens + p_reserve
  WHERE subject = ipk AND day = d;

  UPDATE usage_global
  SET tokens = tokens + p_reserve
  WHERE day = d;

  RETURN jsonb_build_object('ok', true, 'used', u + p_reserve, 'limit', p_limit);
END
$function$;

CREATE OR REPLACE FUNCTION public.forge_secret(p_name text)
RETURNS text
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public', 'vault'
AS $function$
  select decrypted_secret from vault.decrypted_secrets where name = p_name limit 1
$function$;

CREATE OR REPLACE FUNCTION public.forge_settle(p_subject text, p_ip text, p_delta integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare d date := (now() at time zone 'utc')::date;
begin
  update usage_daily set tokens = greatest(0, tokens + p_delta) where subject = p_subject and day = d;
  update usage_daily set tokens = greatest(0, tokens + p_delta) where subject = 'ip:' || p_ip and day = d;
  update usage_global set tokens = greatest(0, tokens + p_delta) where day = d;
end $function$;

REVOKE ALL ON FUNCTION public.forge_cleanup() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.forge_hit(text, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.forge_reserve(text, text, integer, integer, bigint, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.forge_secret(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.forge_settle(text, text, integer) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.forge_cleanup() TO service_role;
GRANT EXECUTE ON FUNCTION public.forge_hit(text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.forge_reserve(text, text, integer, integer, bigint, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.forge_secret(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.forge_settle(text, text, integer) TO service_role;

COMMIT;

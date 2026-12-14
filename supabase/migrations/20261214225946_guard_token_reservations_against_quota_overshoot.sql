-- Reserve estimated prompt + output usage only when the full reservation fits
-- inside every configured daily limit. This prevents a single request from
-- crossing a daily quota even when the remaining balance is smaller than the
-- requested reservation.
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

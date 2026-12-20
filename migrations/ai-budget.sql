-- Work in progress only. Do not deploy. All amounts are integer microdollars.
BEGIN;
CREATE TABLE IF NOT EXISTS ai_budget_reservations (
  reservation_id uuid PRIMARY KEY,
  budget_day date NOT NULL,
  helper_role text NOT NULL CHECK (helper_role ~ '^[a-z0-9_-]{1,80}$'),
  lane text NOT NULL CHECK (lane IN ('openai','gemini','openrouter')),
  max_microdollars bigint NOT NULL CHECK (max_microdollars > 0),
  actual_microdollars bigint CHECK (actual_microdollars >= 0),
  provider_generation_id text UNIQUE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','settled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  settled_at timestamptz,
  CHECK ((status='pending' AND actual_microdollars IS NULL AND settled_at IS NULL) OR
         (status='settled' AND actual_microdollars IS NOT NULL AND settled_at IS NOT NULL AND provider_generation_id IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS ai_budget_day_role_idx ON ai_budget_reservations (budget_day, helper_role);
-- Serialize admission across all server instances. Carry uncertain reservations
-- from past days forward until their provider usage has been reconciled.
CREATE OR REPLACE FUNCTION ai_budget_reserve(p_id uuid, p_role text, p_lane text,
  p_max bigint, p_daily bigint, p_role_daily bigint) RETURNS date
LANGUAGE plpgsql AS $$
DECLARE d date; used numeric; role_used numeric;
BEGIN
  IF p_id IS NULL OR p_role IS NULL OR p_role !~ '^[a-z0-9_-]{1,80}$' OR
     p_lane IS NULL OR p_lane NOT IN ('openai','gemini','openrouter') OR
     p_max IS NULL OR p_daily IS NULL OR p_role_daily IS NULL OR
     p_max <= 0 OR p_daily <= 0 OR p_role_daily <= 0 THEN
    RAISE EXCEPTION 'invalid budget reservation';
  END IF;
  PERFORM pg_advisory_xact_lock(218483926, 901);
  d := (clock_timestamp() AT TIME ZONE 'America/New_York')::date;
  SELECT COALESCE(SUM(CASE WHEN status='pending' THEN max_microdollars ELSE actual_microdollars END),0),
         COALESCE(SUM(CASE WHEN helper_role=p_role THEN CASE WHEN status='pending' THEN max_microdollars ELSE actual_microdollars END ELSE 0 END),0)
  INTO used, role_used FROM ai_budget_reservations
  WHERE budget_day=d OR (status='pending' AND budget_day<d);
  IF used+p_max > p_daily OR role_used+p_max > p_role_daily THEN
    RAISE EXCEPTION 'AI budget exceeded';
  END IF;
  INSERT INTO ai_budget_reservations(reservation_id,budget_day,helper_role,lane,max_microdollars)
    VALUES(p_id,d,p_role,p_lane,p_max);
  RETURN d;
END $$;
CREATE OR REPLACE FUNCTION ai_budget_settle(p_id uuid, p_generation text, p_actual bigint)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE r ai_budget_reservations%ROWTYPE;
BEGIN
  IF p_id IS NULL OR p_generation IS NULL OR length(trim(p_generation))=0 OR
     p_actual IS NULL OR p_actual<0 THEN RAISE EXCEPTION 'invalid AI usage'; END IF;
  PERFORM pg_advisory_xact_lock(218483926, 901);
  SELECT * INTO r FROM ai_budget_reservations WHERE reservation_id=p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'unknown reservation'; END IF;
  IF r.status='settled' THEN
    IF r.provider_generation_id=p_generation AND r.actual_microdollars=p_actual THEN RETURN; END IF;
    RAISE EXCEPTION 'conflicting reconciliation';
  END IF;
  IF p_actual > r.max_microdollars THEN RAISE EXCEPTION 'actual exceeds reservation; investigation required'; END IF;
  UPDATE ai_budget_reservations SET status='settled',provider_generation_id=p_generation,
    actual_microdollars=p_actual,settled_at=clock_timestamp() WHERE reservation_id=p_id;
END $$;
COMMIT;

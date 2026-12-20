-- Apply only to a test database after migration 001, with an admin role.
-- Grant the restricted app role SELECT, INSERT, UPDATE on both tables manually.
BEGIN;
CREATE TABLE IF NOT EXISTS ai_compare_preferences (
 user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
 role text NOT NULL, lane text NOT NULL CHECK (lane IN ('openai','openrouter')),
 PRIMARY KEY(user_id,role));
ALTER TABLE ai_compare_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_compare_preferences FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ai_compare_preferences_self ON ai_compare_preferences;
CREATE POLICY ai_compare_preferences_self ON ai_compare_preferences
 USING (user_id = NULLIF(current_setting('app.user_id',true),'')::uuid)
 WITH CHECK (user_id = NULLIF(current_setting('app.user_id',true),'')::uuid);
-- Shared aggregate contains no private content. Reservations persist on uncertainty.
CREATE TABLE IF NOT EXISTS ai_compare_daily_spend (
 day date PRIMARY KEY, committed numeric NOT NULL DEFAULT 0 CHECK (committed >= 0));
COMMIT;

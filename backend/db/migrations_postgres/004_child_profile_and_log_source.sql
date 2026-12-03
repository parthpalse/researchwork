-- Friendly child profile and who logged each meal. Mirrors db/migrations/008.
ALTER TABLE children ADD COLUMN IF NOT EXISTS nickname TEXT;
ALTER TABLE children ADD COLUMN IF NOT EXISTS avatar TEXT;
ALTER TABLE meal_logs ADD COLUMN IF NOT EXISTS source TEXT;

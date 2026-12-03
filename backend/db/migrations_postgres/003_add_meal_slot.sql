-- Which meal of the day a log belongs to. Mirrors db/migrations/007.
ALTER TABLE meal_logs ADD COLUMN IF NOT EXISTS meal_slot TEXT;
CREATE INDEX IF NOT EXISTS idx_meal_logs_child_date ON meal_logs(child_id, log_date);

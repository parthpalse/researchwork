-- Which meal of the day a log belongs to: breakfast, lunch, snack or dinner (NULL = not given).
ALTER TABLE meal_logs ADD COLUMN meal_slot TEXT;
CREATE INDEX IF NOT EXISTS idx_meal_logs_child_date ON meal_logs(child_id, log_date);

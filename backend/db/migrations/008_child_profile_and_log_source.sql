-- Friendly child profile (nickname + animal avatar) and who logged each meal.
ALTER TABLE children ADD COLUMN nickname TEXT;
ALTER TABLE children ADD COLUMN avatar TEXT;
-- 'child' (kid mode) or 'parent'; NULL for logs saved before this existed
ALTER TABLE meal_logs ADD COLUMN source TEXT;

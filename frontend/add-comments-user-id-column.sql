-- Run in Supabase SQL editor if `comments.user_id` is missing (needed for XP / author attribution).
ALTER TABLE comments ADD COLUMN IF NOT EXISTS user_id TEXT;

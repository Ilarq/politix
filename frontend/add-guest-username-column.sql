-- Add guest_username column to private_discussion_members table
-- This allows guests to have a temporary username while in a private discussion

ALTER TABLE private_discussion_members 
ADD COLUMN IF NOT EXISTS guest_username TEXT;

-- Create index for faster lookups by guest username
CREATE INDEX IF NOT EXISTS idx_private_discussion_members_guest_username 
ON private_discussion_members(guest_username) WHERE guest_username IS NOT NULL;








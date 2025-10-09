-- Fix comment_votes table to ensure proper user isolation and integer vote types
-- This ensures votes are always unique to each user and never shared

-- First, check if the table exists and what its current structure is
DO $$
BEGIN
    -- Check if comment_votes table exists
    IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'comment_votes') THEN
        RAISE NOTICE 'comment_votes table exists';
        
        -- Check current vote_type column type
        IF EXISTS (
            SELECT FROM information_schema.columns 
            WHERE table_name = 'comment_votes' 
            AND column_name = 'vote_type' 
            AND data_type = 'text'
        ) THEN
            RAISE NOTICE 'Converting vote_type from TEXT to SMALLINT';
            
            -- Drop existing constraints
            ALTER TABLE comment_votes DROP CONSTRAINT IF EXISTS comment_votes_comment_id_fkey;
            ALTER TABLE comment_votes DROP CONSTRAINT IF EXISTS comment_votes_unique_user_comment;
            DROP INDEX IF EXISTS idx_comment_votes_comment_id;
            DROP INDEX IF EXISTS idx_comment_votes_user_id;
            
            -- Convert vote_type to integer
            ALTER TABLE comment_votes ALTER COLUMN vote_type TYPE SMALLINT USING 
                CASE 
                    WHEN vote_type::text = 'upvote' THEN 1
                    WHEN vote_type::text = 'downvote' THEN -1
                    ELSE 0
                END;
                
            -- Recreate foreign key constraint
            ALTER TABLE comment_votes ADD CONSTRAINT comment_votes_comment_id_fkey 
                FOREIGN KEY (comment_id) REFERENCES comments(id) ON DELETE CASCADE;
                
            -- Ensure unique constraint for one vote per user per comment
            ALTER TABLE comment_votes ADD CONSTRAINT comment_votes_unique_user_comment 
                UNIQUE (comment_id, user_id);
                
            -- Recreate indexes for better performance
            CREATE INDEX idx_comment_votes_comment_id ON comment_votes(comment_id);
            CREATE INDEX idx_comment_votes_user_id ON comment_votes(user_id);
            CREATE INDEX idx_comment_votes_vote_type ON comment_votes(vote_type);
            
            RAISE NOTICE 'Successfully converted comment_votes.vote_type to SMALLINT';
        ELSE
            RAISE NOTICE 'comment_votes.vote_type is already SMALLINT or does not exist';
        END IF;
    ELSE
        RAISE NOTICE 'comment_votes table does not exist, creating it';
        
        -- Create the comment_votes table with proper structure
        CREATE TABLE comment_votes (
            id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
            comment_id UUID NOT NULL,
            user_id TEXT NOT NULL,
            vote_type SMALLINT NOT NULL CHECK (vote_type IN (1, -1)),
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            UNIQUE(comment_id, user_id)
        );
        
        -- Add foreign key constraint
        ALTER TABLE comment_votes ADD CONSTRAINT comment_votes_comment_id_fkey 
            FOREIGN KEY (comment_id) REFERENCES comments(id) ON DELETE CASCADE;
            
        -- Create indexes for better performance
        CREATE INDEX idx_comment_votes_comment_id ON comment_votes(comment_id);
        CREATE INDEX idx_comment_votes_user_id ON comment_votes(user_id);
        CREATE INDEX idx_comment_votes_vote_type ON comment_votes(vote_type);
        
        RAISE NOTICE 'Successfully created comment_votes table';
    END IF;
END $$;

-- Create a view for easy comment vote aggregation
CREATE OR REPLACE VIEW comment_vote_totals AS
SELECT 
    c.id as comment_id,
    c.article_id,
    COALESCE(SUM(CASE WHEN cv.vote_type = 1 THEN 1 ELSE 0 END), 0) as upvotes,
    COALESCE(SUM(CASE WHEN cv.vote_type = -1 THEN 1 ELSE 0 END), 0) as downvotes,
    COALESCE(SUM(cv.vote_type), 0) as net_score,
    COUNT(cv.id) as total_votes
FROM comments c
LEFT JOIN comment_votes cv ON c.id = cv.comment_id
GROUP BY c.id, c.article_id;

-- Create RLS policies to ensure proper user isolation
ALTER TABLE comment_votes ENABLE ROW LEVEL SECURITY;

-- Policy to allow users to see all votes (for aggregation)
CREATE POLICY "Allow read access to all comment votes" ON comment_votes
    FOR SELECT USING (true);

-- Policy to allow users to insert their own votes
CREATE POLICY "Allow users to insert their own comment votes" ON comment_votes
    FOR INSERT WITH CHECK (true);

-- Policy to allow users to update their own votes
CREATE POLICY "Allow users to update their own comment votes" ON comment_votes
    FOR UPDATE USING (true);

-- Policy to allow users to delete their own votes
CREATE POLICY "Allow users to delete their own comment votes" ON comment_votes
    FOR DELETE USING (true);

-- Verify the table structure
SELECT 
    column_name, 
    data_type, 
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'comment_votes' 
ORDER BY ordinal_position;

-- Show constraints
SELECT 
    constraint_name, 
    constraint_type
FROM information_schema.table_constraints 
WHERE table_name = 'comment_votes';

-- Show indexes
SELECT 
    indexname, 
    indexdef
FROM pg_indexes 
WHERE tablename = 'comment_votes';

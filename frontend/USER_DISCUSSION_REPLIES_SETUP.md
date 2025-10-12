# User Discussion Replies Setup

## Issue
Replies to user discussion posts are not saving because the required database table doesn't exist yet.

## Solution
You need to create the `user_discussion_replies` table in your Supabase database.

## Steps to Fix

### 1. Go to your Supabase Dashboard
- Open your Supabase project dashboard
- Navigate to the **SQL Editor**

### 2. Run the SQL Script
Copy and paste the following SQL into the SQL Editor and execute it:

```sql
-- Create user_discussion_replies table for storing replies to user discussions
CREATE TABLE IF NOT EXISTS user_discussion_replies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    discussion_id UUID NOT NULL,
    user_id TEXT NOT NULL,
    content TEXT NOT NULL,
    author TEXT NOT NULL,
    parent_reply_id UUID REFERENCES user_discussion_replies(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    upvotes INTEGER DEFAULT 0,
    downvotes INTEGER DEFAULT 0
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_user_discussion_replies_discussion_id ON user_discussion_replies(discussion_id);
CREATE INDEX IF NOT EXISTS idx_user_discussion_replies_parent_reply_id ON user_discussion_replies(parent_reply_id);
CREATE INDEX IF NOT EXISTS idx_user_discussion_replies_created_at ON user_discussion_replies(created_at);
CREATE INDEX IF NOT EXISTS idx_user_discussion_replies_user_id ON user_discussion_replies(user_id);

-- Enable Row Level Security
ALTER TABLE user_discussion_replies ENABLE ROW LEVEL SECURITY;

-- Create policy to allow all operations (since we handle auth in the API)
CREATE POLICY "Allow all operations on user_discussion_replies" ON user_discussion_replies
    FOR ALL USING (true) WITH CHECK (true);
```

### 3. Verify the Table was Created
After running the SQL, you should see:
- A new table called `user_discussion_replies` in your database
- The table should have the columns: id, discussion_id, user_id, content, author, parent_reply_id, created_at, upvotes, downvotes

### 4. Test the Feature
Once the table is created, try replying to a user discussion post. The replies should now save properly.

## What This Table Does

The `user_discussion_replies` table stores:
- **Top-level replies** to user discussions (parent_reply_id is null)
- **Nested replies** to other replies (parent_reply_id references another reply)
- **User information** and **content** for each reply
- **Vote counts** for upvotes/downvotes
- **Timestamps** for when replies were created

## Troubleshooting

If you still get errors after creating the table:
1. Check that the table was created successfully in your Supabase dashboard
2. Verify that Row Level Security is enabled
3. Make sure the policy allows all operations
4. Check the browser console for any additional error messages

## Files Modified

The following files were created/modified to implement this feature:
- `src/app/api/discussions/user-replies/route.ts` - API endpoint for replies
- `src/app/discussions/page.tsx` - Frontend reply handling
- `create-user-discussion-replies-table.sql` - SQL script for table creation
- `USER_DISCUSSION_REPLIES_SETUP.md` - This setup guide

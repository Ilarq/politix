-- Create user_preferences table
CREATE TABLE IF NOT EXISTS user_preferences (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id TEXT,
  session_id TEXT,
  preference_key TEXT NOT NULL,
  preference_value TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create user_sessions table for anonymous users
CREATE TABLE IF NOT EXISTS user_sessions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id TEXT UNIQUE NOT NULL,
  user_id TEXT,
  is_anonymous BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_user_preferences_user_id ON user_preferences(user_id);
CREATE INDEX IF NOT EXISTS idx_user_preferences_session_id ON user_preferences(session_id);
CREATE INDEX IF NOT EXISTS idx_user_preferences_key ON user_preferences(preference_key);
CREATE INDEX IF NOT EXISTS idx_user_sessions_session_id ON user_sessions(session_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id);

-- Enable Row Level Security
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_sessions ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for user_preferences
CREATE POLICY "Users can view their own preferences" ON user_preferences
  FOR SELECT USING (
    auth.uid()::text = user_id OR 
    session_id IN (
      SELECT session_id FROM user_sessions 
      WHERE session_id = current_setting('request.headers')::json->>'x-session-id'
    )
  );

CREATE POLICY "Users can insert their own preferences" ON user_preferences
  FOR INSERT WITH CHECK (
    auth.uid()::text = user_id OR 
    session_id IN (
      SELECT session_id FROM user_sessions 
      WHERE session_id = current_setting('request.headers')::json->>'x-session-id'
    )
  );

CREATE POLICY "Users can update their own preferences" ON user_preferences
  FOR UPDATE USING (
    auth.uid()::text = user_id OR 
    session_id IN (
      SELECT session_id FROM user_sessions 
      WHERE session_id = current_setting('request.headers')::json->>'x-session-id'
    )
  );

CREATE POLICY "Users can delete their own preferences" ON user_preferences
  FOR DELETE USING (
    auth.uid()::text = user_id OR 
    session_id IN (
      SELECT session_id FROM user_sessions 
      WHERE session_id = current_setting('request.headers')::json->>'x-session-id'
    )
  );

-- Create RLS policies for user_sessions
CREATE POLICY "Users can view their own sessions" ON user_sessions
  FOR SELECT USING (
    auth.uid()::text = user_id OR 
    session_id = current_setting('request.headers')::json->>'x-session-id'
  );

CREATE POLICY "Users can insert their own sessions" ON user_sessions
  FOR INSERT WITH CHECK (
    auth.uid()::text = user_id OR 
    session_id = current_setting('request.headers')::json->>'x-session-id'
  );

CREATE POLICY "Users can update their own sessions" ON user_sessions
  FOR UPDATE USING (
    auth.uid()::text = user_id OR 
    session_id = current_setting('request.headers')::json->>'x-session-id'
  );

-- Grant permissions
GRANT SELECT, INSERT, UPDATE, DELETE ON user_preferences TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON user_preferences TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON user_sessions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON user_sessions TO anon;

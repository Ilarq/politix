-- Create feedback_reports table for storing user feedback and reports
CREATE TABLE IF NOT EXISTS feedback_reports (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  type TEXT NOT NULL, -- 'feedback', 'report', 'bug', etc.
  target_id TEXT NOT NULL, -- ID of the item being reported (comment, question, etc.)
  reason TEXT NOT NULL, -- Reason for the report
  description TEXT, -- Detailed description
  reporter_email TEXT, -- Email of the person reporting
  status TEXT DEFAULT 'pending', -- 'pending', 'reviewed', 'resolved', 'dismissed'
  admin_notes TEXT, -- Admin notes about the report
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better performance (only if they don't exist)
CREATE INDEX IF NOT EXISTS idx_feedback_reports_type ON feedback_reports(type);
CREATE INDEX IF NOT EXISTS idx_feedback_reports_status ON feedback_reports(status);
CREATE INDEX IF NOT EXISTS idx_feedback_reports_created_at ON feedback_reports(created_at);

-- Enable RLS (Row Level Security)
ALTER TABLE feedback_reports ENABLE ROW LEVEL SECURITY;

-- Drop existing policy if it exists, then create new one
DROP POLICY IF EXISTS "Allow all operations on feedback_reports" ON feedback_reports;
CREATE POLICY "Allow all operations on feedback_reports" ON feedback_reports
  FOR ALL USING (true) WITH CHECK (true);

-- Create function to update updated_at timestamp (only if it doesn't exist)
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Drop existing trigger if it exists, then create new one
DROP TRIGGER IF EXISTS update_feedback_reports_updated_at ON feedback_reports;
CREATE TRIGGER update_feedback_reports_updated_at 
  BEFORE UPDATE ON feedback_reports 
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

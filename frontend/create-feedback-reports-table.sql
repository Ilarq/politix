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

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_feedback_reports_type ON feedback_reports(type);
CREATE INDEX IF NOT EXISTS idx_feedback_reports_status ON feedback_reports(status);
CREATE INDEX IF NOT EXISTS idx_feedback_reports_created_at ON feedback_reports(created_at);

-- Enable RLS (Row Level Security)
ALTER TABLE feedback_reports ENABLE ROW LEVEL SECURITY;

-- Create policy to allow all operations (for now, can be restricted later)
CREATE POLICY "Allow all operations on feedback_reports" ON feedback_reports
  FOR ALL USING (true) WITH CHECK (true);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_feedback_reports_updated_at 
  BEFORE UPDATE ON feedback_reports 
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

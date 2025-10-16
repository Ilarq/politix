import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(request: NextRequest) {
  try {
    console.log('Creating feedback_reports table...');
    
    // Create the table
    const { error: createError } = await supabase.rpc('exec_sql', {
      sql: `
        CREATE TABLE IF NOT EXISTS feedback_reports (
          id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
          type TEXT NOT NULL,
          target_id TEXT NOT NULL,
          reason TEXT NOT NULL,
          description TEXT,
          reporter_email TEXT,
          status TEXT DEFAULT 'pending',
          admin_notes TEXT,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
      `
    });

    if (createError) {
      console.error('Error creating table:', createError);
      return NextResponse.json({ 
        error: 'Failed to create table',
        details: createError.message 
      }, { status: 500 });
    }

    // Create indexes
    const { error: indexError } = await supabase.rpc('exec_sql', {
      sql: `
        CREATE INDEX IF NOT EXISTS idx_feedback_reports_type ON feedback_reports(type);
        CREATE INDEX IF NOT EXISTS idx_feedback_reports_status ON feedback_reports(status);
        CREATE INDEX IF NOT EXISTS idx_feedback_reports_created_at ON feedback_reports(created_at);
      `
    });

    if (indexError) {
      console.error('Error creating indexes:', indexError);
      // Don't fail the whole operation for index errors
    }

    // Enable RLS
    const { error: rlsError } = await supabase.rpc('exec_sql', {
      sql: `
        ALTER TABLE feedback_reports ENABLE ROW LEVEL SECURITY;
      `
    });

    if (rlsError) {
      console.error('Error enabling RLS:', rlsError);
    }

    // Create policy
    const { error: policyError } = await supabase.rpc('exec_sql', {
      sql: `
        CREATE POLICY "Allow all operations on feedback_reports" ON feedback_reports
          FOR ALL USING (true) WITH CHECK (true);
      `
    });

    if (policyError) {
      console.error('Error creating policy:', policyError);
    }

    console.log('Successfully created feedback_reports table');
    
    return NextResponse.json({ 
      success: true, 
      message: 'Feedback reports table created successfully' 
    });

  } catch (error) {
    console.error('Error in create-feedback-reports-table:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

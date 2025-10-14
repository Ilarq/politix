import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(request: NextRequest) {
  try {
    const { type, targetId, reason, description, email, message } = await request.json();

    // Handle both report format and feedback format
    if (email && message) {
      // This is feedback format from settings page
      const { error } = await supabase
        .from('feedback_reports')
        .insert({
          type: 'feedback',
          target_id: 'general',
          reason: 'user_feedback',
          description: message,
          reporter_email: email,
          status: 'pending',
          created_at: new Date().toISOString()
        });

      if (error) {
        console.error('Error saving feedback to database:', error);
        
        // If table doesn't exist, provide helpful error message
        if (error.code === 'PGRST205' || error.message.includes('Could not find the table')) {
          return NextResponse.json({ 
            error: 'Feedback system not set up. Please contact administrator.',
            details: 'The feedback_reports table needs to be created in the database.'
          }, { status: 503 });
        }
        
        return NextResponse.json({ error: 'Failed to save feedback' }, { status: 500 });
      }

      return NextResponse.json({ 
        success: true, 
        message: 'Feedback submitted successfully.',
        reportId: `feedback-${Date.now()}`
      });
    }

    // Handle report format from discussions page
    if (!type || !targetId || !reason) {
      return NextResponse.json({ 
        error: 'Type, targetId, and reason are required' 
      }, { status: 400 });
    }

    console.log(`Received report: ${type} for ${targetId}, reason: ${reason}`);

    const { error } = await supabase
      .from('feedback_reports')
      .insert({
        type,
        target_id: targetId,
        reason,
        description: description || '',
        reporter_email: email || 'anonymous',
        status: 'pending',
        created_at: new Date().toISOString()
      });

    if (error) {
      console.error('Error saving report to database:', error);
      
      // If table doesn't exist, provide helpful error message
      if (error.code === 'PGRST205' || error.message.includes('Could not find the table')) {
        return NextResponse.json({ 
          error: 'Report system not set up. Please contact administrator.',
          details: 'The feedback_reports table needs to be created in the database.'
        }, { status: 503 });
      }
      
      return NextResponse.json({ error: 'Failed to save report' }, { status: 500 });
    }

    const reportId = `report-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;

    return NextResponse.json({ 
      success: true, 
      message: 'Report submitted successfully.',
      reportId,
      type,
      targetId,
      reason
    });
  } catch (error) {
    console.error('Error submitting report:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}


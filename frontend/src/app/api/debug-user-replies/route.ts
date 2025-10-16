import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function GET() {
  try {
    // Check user_discussion_replies table
    const { data: replies, error } = await supabase
      .from('user_discussion_replies')
      .select('*')
      .limit(10);

    if (error) {
      return NextResponse.json({ error: 'Failed to fetch replies', details: error }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      replies: replies,
      count: replies?.length || 0
    });

  } catch (error) {
    console.error('Error in debug-user-replies:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(request: NextRequest) {
  try {
    // Reset all discussions to 0-0
    const { data, error: updateErr } = await supabase
      .from('user_discussions')
      .update({ upvotes: 0, downvotes: 0 })
      .select();

    if (updateErr) {
      return NextResponse.json({ error: 'Failed to reset counts', details: updateErr.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, updated: Array.isArray(data) ? data.length : 0 });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}



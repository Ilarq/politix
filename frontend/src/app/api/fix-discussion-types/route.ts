import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(request: NextRequest) {
  try {
    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    console.log('Starting discussion types migration...');

    // First, check current types
    const { data: beforeCounts, error: beforeError } = await supabase
      .from('user_discussions')
      .select('type')
      .not('type', 'is', null);

    if (beforeError) {
      console.error('Error fetching before counts:', beforeError);
      return NextResponse.json({ error: 'Failed to fetch before counts' }, { status: 500 });
    }

    const beforeTypes = beforeCounts?.reduce((acc, item) => {
      acc[item.type] = (acc[item.type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>) || {};

    console.log('Before migration - discussion types:', beforeTypes);

    // Update discussions that have article_id to be type 'user' (article discussions)
    const { error: updateUserError } = await supabase
      .from('user_discussions')
      .update({ type: 'user' })
      .not('article_id', 'is', null)
      .or('type.is.null,type.eq.general,type.eq.');

    if (updateUserError) {
      console.error('Error updating user discussions:', updateUserError);
      return NextResponse.json({ error: 'Failed to update user discussions' }, { status: 500 });
    }

    // Update discussions that don't have article_id to be type 'user_question' (user questions)
    const { error: updateQuestionError } = await supabase
      .from('user_discussions')
      .update({ type: 'user_question' })
      .is('article_id', null)
      .or('type.is.null,type.eq.general,type.eq.');

    if (updateQuestionError) {
      console.error('Error updating user questions:', updateQuestionError);
      return NextResponse.json({ error: 'Failed to update user questions' }, { status: 500 });
    }

    // Set default type for any remaining null values
    const { error: updateNullError } = await supabase
      .from('user_discussions')
      .update({ type: 'user_question' })
      .is('type', null);

    if (updateNullError) {
      console.error('Error updating null types:', updateNullError);
      return NextResponse.json({ error: 'Failed to update null types' }, { status: 500 });
    }

    // Check final counts
    const { data: afterCounts, error: afterError } = await supabase
      .from('user_discussions')
      .select('type');

    if (afterError) {
      console.error('Error fetching after counts:', afterError);
      return NextResponse.json({ error: 'Failed to fetch after counts' }, { status: 500 });
    }

    const afterTypes = afterCounts?.reduce((acc, item) => {
      acc[item.type] = (acc[item.type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>) || {};

    console.log('After migration - discussion types:', afterTypes);

    return NextResponse.json({
      success: true,
      message: 'Discussion types migration completed',
      beforeTypes,
      afterTypes,
      totalDiscussions: afterCounts?.length || 0
    });
  } catch (error) {
    console.error('Error in migration:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

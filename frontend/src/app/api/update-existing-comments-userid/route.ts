import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function POST(request: NextRequest) {
  try {
    console.log('=== UPDATING EXISTING COMMENTS USER_ID ===');

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    // First, let's see what comments we have with null user_id
    const { data: nullComments, error: fetchError } = await supabase
      .from('comments')
      .select('id, author, user_id, created_at')
      .is('user_id', null)
      .order('created_at', { ascending: false })
      .limit(10);

    if (fetchError) {
      console.error('Error fetching null comments:', fetchError);
      return NextResponse.json({ error: 'Failed to fetch comments' }, { status: 500 });
    }

    console.log('Found comments with null user_id:', nullComments);

    // Update comments by 'buntiy' to have the current user's ID
    const { data: buntiyUpdate, error: buntiyError } = await supabase
      .from('comments')
      .update({ user_id: 'user_33fkz44UV8GuvOL2CDfOkoYLv2l' })
      .is('user_id', null)
      .eq('author', 'buntiy');

    if (buntiyError) {
      console.error('Error updating buntiy comments:', buntiyError);
    } else {
      console.log('Updated buntiy comments:', buntiyUpdate);
    }

    // Update comments by 'daniel' to have the current user's ID
    const { data: danielUpdate, error: danielError } = await supabase
      .from('comments')
      .update({ user_id: 'user_33fkz44UV8GuvOL2CDfOkoYLv2l' })
      .is('user_id', null)
      .eq('author', 'daniel');

    if (danielError) {
      console.error('Error updating daniel comments:', danielError);
    } else {
      console.log('Updated daniel comments:', danielUpdate);
    }

    // Update comments with political affiliation suffixes
    const { data: buntiySuffixUpdate, error: buntiySuffixError } = await supabase
      .from('comments')
      .update({ user_id: 'user_33fkz44UV8GuvOL2CDfOkoYLv2l' })
      .is('user_id', null)
      .like('author', 'buntiy%');

    if (buntiySuffixError) {
      console.error('Error updating buntiy suffix comments:', buntiySuffixError);
    } else {
      console.log('Updated buntiy suffix comments:', buntiySuffixUpdate);
    }

    const { data: danielSuffixUpdate, error: danielSuffixError } = await supabase
      .from('comments')
      .update({ user_id: 'user_33fkz44UV8GuvOL2CDfOkoYLv2l' })
      .is('user_id', null)
      .like('author', 'daniel%');

    if (danielSuffixError) {
      console.error('Error updating daniel suffix comments:', danielSuffixError);
    } else {
      console.log('Updated daniel suffix comments:', danielSuffixUpdate);
    }

    // Update other users with anonymous IDs
    const { data: bidenUpdate, error: bidenError } = await supabase
      .from('comments')
      .update({ user_id: 'user_biden_anonymous' })
      .is('user_id', null)
      .like('author', 'biden%');

    if (bidenError) {
      console.error('Error updating biden comments:', bidenError);
    } else {
      console.log('Updated biden comments:', bidenUpdate);
    }

    const { data: testUserUpdate, error: testUserError } = await supabase
      .from('comments')
      .update({ user_id: 'user_test_anonymous' })
      .is('user_id', null)
      .like('author', 'Test User%');

    if (testUserError) {
      console.error('Error updating test user comments:', testUserError);
    } else {
      console.log('Updated test user comments:', testUserUpdate);
    }

    // Check the results
    const { data: updatedComments, error: checkError } = await supabase
      .from('comments')
      .select('id, author, user_id, created_at')
      .not('user_id', 'is', null)
      .order('created_at', { ascending: false })
      .limit(10);

    if (checkError) {
      console.error('Error checking updated comments:', checkError);
    } else {
      console.log('Updated comments with user_id:', updatedComments);
    }

    return NextResponse.json({ 
      success: true, 
      message: 'Updated existing comments with user_id',
      updatedComments: updatedComments
    });

  } catch (error) {
    console.error('Error updating comments:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

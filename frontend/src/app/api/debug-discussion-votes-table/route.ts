import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function GET(request: NextRequest) {
  try {
    console.log('=== DEBUG DISCUSSION VOTES TABLE ===');
    
    // Check if discussion_votes table exists
    console.log('1. Checking if discussion_votes table exists...');
    const { data: discussionVotesData, error: discussionVotesError } = await supabase
      .from('discussion_votes')
      .select('*')
      .limit(1);

    console.log('discussion_votes table check:', {
      data: discussionVotesData,
      error: discussionVotesError
    });

    // Check what tables exist that contain 'vote' in the name
    console.log('2. Checking for other vote-related tables...');
    
    // Try article_votes table
    const { data: articleVotesData, error: articleVotesError } = await supabase
      .from('article_votes')
      .select('*')
      .limit(1);

    console.log('article_votes table check:', {
      data: articleVotesData,
      error: articleVotesError
    });

    // Try comment_votes table
    const { data: commentVotesData, error: commentVotesError } = await supabase
      .from('comment_votes')
      .select('*')
      .limit(1);

    console.log('comment_votes table check:', {
      data: commentVotesData,
      error: commentVotesError
    });

    // Try votes table
    const { data: votesData, error: votesError } = await supabase
      .from('votes')
      .select('*')
      .limit(1);

    console.log('votes table check:', {
      data: votesData,
      error: votesError
    });

    // Check user_discussions table structure
    console.log('3. Checking user_discussions table structure...');
    const { data: userDiscussionsData, error: userDiscussionsError } = await supabase
      .from('user_discussions')
      .select('*')
      .limit(1);

    console.log('user_discussions table check:', {
      data: userDiscussionsData,
      error: userDiscussionsError
    });

    return NextResponse.json({
      success: true,
      tables: {
        discussion_votes: {
          exists: !discussionVotesError,
          error: discussionVotesError,
          sampleData: discussionVotesData
        },
        article_votes: {
          exists: !articleVotesError,
          error: articleVotesError,
          sampleData: articleVotesData
        },
        comment_votes: {
          exists: !commentVotesError,
          error: commentVotesError,
          sampleData: commentVotesData
        },
        votes: {
          exists: !votesError,
          error: votesError,
          sampleData: votesData
        },
        user_discussions: {
          exists: !userDiscussionsError,
          error: userDiscussionsError,
          sampleData: userDiscussionsData
        }
      }
    });

  } catch (error) {
    console.error('Error in debug discussion votes table:', error);
    return NextResponse.json({ 
      error: 'Internal server error', 
      details: error 
    }, { status: 500 });
  }
}

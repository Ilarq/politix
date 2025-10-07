import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { auth } from '@clerk/nextjs/server';
import { getUserIdFromRequest } from '@/lib/user-id-helper';

// Global approval rating storage - this will be shared across all API routes
declare global {
  var __approvalData: {
    approve: number;
    disapprove: number;
    percentage: number;
    totalVotes: number;
    lastUpdated: Date;
  } | undefined;
  var __userApprovalVotes: Record<string, 'approve' | 'disapprove'> | undefined;
}

// Initialize global storage if it doesn't exist
if (!global.__approvalData) {
  global.__approvalData = {
    approve: 0,
    disapprove: 0,
    percentage: 0,
    totalVotes: 0,
    lastUpdated: new Date()
  };
}

if (!global.__userApprovalVotes) {
  global.__userApprovalVotes = {};
}

const approvalData = global.__approvalData;
const userVotes = global.__userApprovalVotes;

export async function GET() {
  try {
    if (!supabase) {
      return NextResponse.json({
        success: true,
        data: {
          approve: 0,
          disapprove: 0,
          percentage: 0,
          totalVotes: 0,
          lastUpdated: new Date()
        }
      });
    }

    // Create a UUID-compatible hash for the article ID
    const crypto = require('crypto');
    const hash = crypto.createHash('md5').update('approval-rating').digest('hex');
    const uuidArticleId = `${hash.substring(0, 8)}-${hash.substring(8, 12)}-${hash.substring(12, 16)}-${hash.substring(16, 20)}-${hash.substring(20, 32)}`;
    
    const { data: votesData, error } = await supabase
      .from('votes')
      .select('vote_type')
      .eq('article_id', uuidArticleId);

    if (error) {
      console.error('Error fetching votes:', error);
      return NextResponse.json({
        success: true,
        data: {
          approve: 0,
          disapprove: 0,
          percentage: 0,
          totalVotes: 0,
          lastUpdated: new Date()
        }
      });
    }

    // Calculate totals from individual votes
    const approve = votesData?.filter(v => v.vote_type === 'approve').length || 0;
    const disapprove = votesData?.filter(v => v.vote_type === 'disapprove').length || 0;
    const totalVotes = approve + disapprove;
    const percentage = totalVotes > 0 ? Math.round((approve / totalVotes) * 100) : 0;

    const currentApproval = {
      approve,
      disapprove,
      percentage,
      totalVotes,
      lastUpdated: new Date()
    };

    return NextResponse.json({
      success: true,
      data: currentApproval
    });
  } catch (error) {
    console.error('Error fetching approval rating:', error);
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to fetch approval rating' 
    }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    if (!supabase) {
      return NextResponse.json({
        success: false,
        error: 'Database not configured'
      }, { status: 500 });
    }

    const body = await request.json();
    const { vote } = body; // 'approve' or 'disapprove'
    
    // Get user ID from Clerk authentication or request body
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
    } catch (authError) {
      console.log('Clerk auth not available, using fallback approach');
    }
    
    // If no authenticated user ID, get from request body (for anonymous users)
    if (!userId) {
      userId = getUserIdFromRequest(body);
      console.log('Using user ID from request:', userId);
    }
    
    if (vote !== 'approve' && vote !== 'disapprove') {
      return NextResponse.json({
        success: false,
        error: 'Invalid vote type. Must be "approve" or "disapprove"'
      }, { status: 400 });
    }

    // Create a UUID-compatible hash for the article ID
    const crypto = require('crypto');
    const hash = crypto.createHash('md5').update('approval-rating').digest('hex');
    const uuidArticleId = `${hash.substring(0, 8)}-${hash.substring(8, 12)}-${hash.substring(12, 16)}-${hash.substring(16, 20)}-${hash.substring(20, 32)}`;
    
    // Ensure the article exists in the articles table
    const { error: articleError } = await supabase
      .from('articles')
      .upsert({
        id: uuidArticleId,
        title: 'Presidential Approval Rating',
        content: 'Live presidential approval rating poll',
        source: 'Politix Platform',
        published_at: new Date().toISOString(),
        created_at: new Date().toISOString()
      });

    if (articleError) {
      console.error('Error creating/updating article:', articleError);
      return NextResponse.json({
        success: false,
        error: 'Failed to create article entry'
      }, { status: 500 });
    }

    // Check if user already voted
    const { data: existingVote } = await supabase
      .from('votes')
      .select('vote_type')
      .eq('article_id', uuidArticleId)
      .eq('user_id', userId)
      .single();

    // If user already voted, delete the old vote
    if (existingVote) {
      await supabase
        .from('votes')
        .delete()
        .eq('article_id', uuidArticleId)
        .eq('user_id', userId);
    }

    // Insert new vote
    const { error: insertError } = await supabase
      .from('votes')
      .insert({
        id: crypto.randomUUID(),
        article_id: uuidArticleId,
        user_id: userId,
        vote_type: vote,
        created_at: new Date().toISOString()
      });

    if (insertError) {
      console.error('Error inserting vote:', insertError);
      return NextResponse.json({
        success: false,
        error: 'Failed to record vote'
      }, { status: 500 });
    }

    // Get updated totals from Supabase
    const { data: votesData, error: fetchError } = await supabase
      .from('votes')
      .select('vote_type')
      .eq('article_id', uuidArticleId);

    if (fetchError) {
      console.error('Error fetching votes:', fetchError);
      return NextResponse.json({
        success: false,
        error: 'Failed to fetch updated totals'
      }, { status: 500 });
    }

    // Calculate totals
    const approve = votesData?.filter(v => v.vote_type === 'approve').length || 0;
    const disapprove = votesData?.filter(v => v.vote_type === 'disapprove').length || 0;
    const totalVotes = approve + disapprove;
    const percentage = totalVotes > 0 ? Math.round((approve / totalVotes) * 100) : 0;

    const currentApproval = {
      approve,
      disapprove,
      percentage,
      totalVotes,
      lastUpdated: new Date()
    };
    
    return NextResponse.json({
      success: true,
      message: `Vote recorded: ${vote}`,
      data: currentApproval
    });
  } catch (error) {
    console.error('Error recording approval vote:', error);
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to record vote' 
    }, { status: 500 });
  }
}


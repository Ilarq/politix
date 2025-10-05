import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function POST() {
  try {
    if (!supabase) {
      return NextResponse.json({
        success: false,
        error: 'Database not configured'
      }, { status: 500 });
    }

    // Create a UUID-compatible hash for the article ID
    const crypto = require('crypto');
    const hash = crypto.createHash('md5').update('approval-rating').digest('hex');
    const uuidArticleId = `${hash.substring(0, 8)}-${hash.substring(8, 12)}-${hash.substring(12, 16)}-${hash.substring(16, 20)}-${hash.substring(20, 32)}`;
    
    // Delete all votes for the approval rating
    const { error } = await supabase
      .from('votes')
      .delete()
      .eq('article_id', uuidArticleId);

    if (error) {
      console.error('Error resetting votes:', error);
      return NextResponse.json({
        success: false,
        error: 'Failed to reset votes'
      }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: 'Approval rating votes reset to 0',
      data: {
        approve: 0,
        disapprove: 0,
        percentage: 0,
        totalVotes: 0,
        lastUpdated: new Date()
      }
    });
  } catch (error) {
    console.error('Error resetting approval votes:', error);
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to reset votes' 
    }, { status: 500 });
  }
}


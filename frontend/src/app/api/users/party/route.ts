import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { politicalAffiliation } = body;
    
    if (!politicalAffiliation) {
      return NextResponse.json({ 
        error: 'Political affiliation is required' 
      }, { status: 400 });
    }

    // Validate political affiliation
    const validAffiliations = [
      'Democrat',
      'Republican', 
      'Libertarian',
      'Green',
      'Independent',
      'Not Affiliated',
      'Prefer not to say'
    ];

    if (!validAffiliations.includes(politicalAffiliation)) {
      return NextResponse.json({ 
        error: 'Invalid political affiliation' 
      }, { status: 400 });
    }

    if (!supabase) {
      return NextResponse.json({ 
        error: 'Database not configured' 
      }, { status: 500 });
    }

    // For now, use a simple approach without user authentication
    // Generate a unique ID based on the political affiliation and timestamp
    const hash = crypto.createHash('md5').update(`political_affiliation_${Date.now()}`).digest('hex');
    const preferenceId = `${hash.substring(0, 8)}-${hash.substring(8, 12)}-${hash.substring(12, 16)}-${hash.substring(16, 20)}-${hash.substring(20, 32)}`;

    // Store political affiliation in the articles table as a user preference
    const { data, error } = await supabase
      .from('articles')
      .upsert({
        id: preferenceId,
        title: 'USER_POLITICAL_AFFILIATION',
        content: politicalAffiliation,
        source: 'Politix',
        url: '#political-affiliation-preference',
        published_at: new Date().toISOString()
      })
      .select();

    if (error) {
      console.error('Error storing political affiliation:', error);
      return NextResponse.json({ 
        error: 'Failed to save political affiliation' 
      }, { status: 500 });
    }

    console.log(`Successfully stored political affiliation "${politicalAffiliation}"`);

    return NextResponse.json({ 
      success: true, 
      message: 'Political affiliation updated successfully',
      politicalAffiliation 
    });
  } catch (error) {
    console.error('Error updating political affiliation:', error);
    return NextResponse.json({ 
      error: 'Internal server error' 
    }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    if (!supabase) {
      return NextResponse.json({ 
        error: 'Database not configured' 
      }, { status: 500 });
    }

    // For now, return a default affiliation since we don't have user authentication working
    // In the future, this would fetch the user's saved political affiliation
    return NextResponse.json({ 
      success: true, 
      politicalAffiliation: 'Not Affiliated'
    });
  } catch (error) {
    console.error('Error fetching political affiliation:', error);
    return NextResponse.json({ 
      error: 'Internal server error' 
    }, { status: 500 });
  }
}


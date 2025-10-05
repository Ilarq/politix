import { NextRequest, NextResponse } from 'next/server';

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
      'Prefer not to say'
    ];

    if (!validAffiliations.includes(politicalAffiliation)) {
      return NextResponse.json({ 
        error: 'Invalid political affiliation' 
      }, { status: 400 });
    }

    // In a real app, you would update the user's political affiliation in the database
    // For now, we'll just return success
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
    // In a real app, you would fetch the user's political affiliation from the database
    // For now, we'll return a default affiliation
    return NextResponse.json({ 
      success: true, 
      politicalAffiliation: 'Independent'
    });
  } catch (error) {
    console.error('Error fetching political affiliation:', error);
    return NextResponse.json({ 
      error: 'Internal server error' 
    }, { status: 500 });
  }
}


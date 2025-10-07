import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    // Check if there's a political affiliation in the request headers (sent from client)
    const clientAffiliation = request.headers.get('x-political-affiliation');
    
    if (clientAffiliation) {
      return NextResponse.json({ 
        success: true,
        politicalAffiliation: clientAffiliation
      });
    }
    
    // Default fallback
    return NextResponse.json({ 
      success: true,
      politicalAffiliation: 'Not Affiliated'
    });
  } catch (error) {
    console.error('Error fetching user political affiliation:', error);
    return NextResponse.json({ 
      error: 'Internal server error' 
    }, { status: 500 });
  }
}

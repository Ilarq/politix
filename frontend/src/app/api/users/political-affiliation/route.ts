import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

// Valid political affiliations
const VALID_AFFILIATIONS = [
  'Democrat',
  'Republican', 
  'Independent',
  'Libertarian',
  'Green',
  'Not Affiliated'
];

// GET: Get user's political affiliation
export async function GET() {
  try {
    // For now, return default affiliation without authentication
    // TODO: Add proper authentication later
    return NextResponse.json({
      success: true,
      affiliation: 'Not Affiliated',
      validAffiliations: VALID_AFFILIATIONS,
      message: 'Default affiliation returned (authentication not implemented yet)'
    });

  } catch (error) {
    console.error('Error in political affiliation GET:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

// POST: Set user's political affiliation
export async function POST(request: Request) {
  try {
    const { affiliation } = await request.json();

    // Validate affiliation
    if (!VALID_AFFILIATIONS.includes(affiliation)) {
      return NextResponse.json({ 
        error: 'Invalid political affiliation',
        validAffiliations: VALID_AFFILIATIONS
      }, { status: 400 });
    }

    // For now, just return success without saving
    // TODO: Add proper authentication and database saving later
    return NextResponse.json({
      success: true,
      affiliation,
      message: 'Affiliation updated (authentication not implemented yet)'
    });

  } catch (error) {
    console.error('Error in political affiliation POST:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
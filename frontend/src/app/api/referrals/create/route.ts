import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth, currentUser, getAuth } from '@clerk/nextjs/server';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

// Generate a unique referral code
function generateReferralCode(userId: string): string {
  // Create a short, memorable code: 8 characters, alphanumeric
  const hash = crypto.createHash('md5').update(`${userId}-${Date.now()}`).digest('hex');
  const shortCode = hash.substring(0, 8).toUpperCase();
  return shortCode;
}

export async function POST(request: NextRequest) {
  try {
    let userId: string | null = null;
    
    // First, try to get userId from request body (passed from frontend)
    try {
      const body = await request.json();
      if (body.userId) {
        userId = body.userId;
      }
    } catch (bodyError) {
      // Request body might not be JSON or might be empty
    }
    
    if (!userId) {
      // Fallback: Try different Clerk auth methods in order of reliability
      try {
        // Method 1: Try getAuth with request (works with middleware)
        const { userId: authUserId } = getAuth(request);
        if (authUserId) {
          userId = authUserId;
        }
      } catch (getAuthError) {
        // Method 2: Try currentUser
        try {
          const user = await currentUser();
          if (user) {
            userId = user.id;
          }
        } catch (currentUserError) {
          // Method 3: Fallback to auth()
          try {
            const authResult = await auth();
            userId = authResult?.userId || null;
          } catch (authError) {
            // If all fail, userId remains null
          }
        }
      }
    }

    if (!userId) {
      return NextResponse.json({
        success: false,
        error: 'Authentication required',
        hint: 'Please ensure you are signed in and try again'
      }, { status: 401 });
    }

    // Check if user already has a referral code
    const { data: existingReferral, error: checkError } = await supabase
      .from('user_referrals')
      .select('*')
      .eq('user_id', userId)
      .single();

    // Check if table doesn't exist or permission denied
    if (checkError) {
      // PGRST116 = no rows (this is okay, user doesn't have a code yet)
      if (checkError.code === 'PGRST116') {
        // This is fine - user doesn't have a referral code yet
      } else if (checkError.code === 'PGRST205' || checkError.code === '42P01' || checkError.message.includes('Could not find the table') || checkError.message.includes('does not exist')) {
        return NextResponse.json({
          success: false,
          error: 'Referral system not set up',
          details: 'The user_referrals table needs to be created in the database. Please run the SQL script: create-referral-tables.sql',
          sqlScript: 'create-referral-tables.sql',
          instructions: [
            '1. Go to your Supabase dashboard',
            '2. Navigate to SQL Editor',
            '3. Copy the contents of frontend/create-referral-tables.sql',
            '4. Paste and run the SQL script',
            '5. The referral system will be ready to use!'
          ]
        }, { status: 503 });
      } else if (checkError.code === '42501' || checkError.message.includes('permission denied') || checkError.message.includes('new row violates row-level security')) {
        return NextResponse.json({
          success: false,
          error: 'Permission denied',
          details: 'RLS policies may not be set up correctly. Please ensure you ran the complete SQL script including RLS policies.',
          errorCode: checkError.code,
          errorMessage: checkError.message,
          sqlScript: 'create-referral-tables.sql'
        }, { status: 500 });
      } else {
        // Return the actual error for debugging
        return NextResponse.json({
          success: false,
          error: 'Database error',
          details: checkError.message,
          errorCode: checkError.code,
          hint: 'This might be an RLS policy issue. Check that the SQL script was run completely.'
        }, { status: 500 });
      }
    }

    // If user already has a referral code, return it
    if (existingReferral) {
      // Return existing referral code
      return NextResponse.json({
        success: true,
        referralCode: existingReferral.referral_code,
        referralLink: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://www.debatepolitix.com'}/?ref=${existingReferral.referral_code}`,
        referralCount: existingReferral.referral_count || 0,
        message: 'Using existing referral code'
      });
    }

    // Generate new referral code
    let referralCode = generateReferralCode(userId);
    
    // Ensure uniqueness (check if code exists)
    let isUnique = false;
    let attempts = 0;
    while (!isUnique && attempts < 10) {
      const { data: existing } = await supabase
        .from('user_referrals')
        .select('referral_code')
        .eq('referral_code', referralCode)
        .single();
      
      if (!existing) {
        isUnique = true;
      } else {
        referralCode = generateReferralCode(`${userId}-${attempts}`);
        attempts++;
      }
    }

    // Create referral record (use upsert to handle race conditions)
    const { data: newReferral, error: insertError } = await supabase
      .from('user_referrals')
      .upsert({
        user_id: userId,
        referral_code: referralCode,
        referral_count: 0,
        created_at: new Date().toISOString()
      }, {
        onConflict: 'user_id'
      })
      .select()
      .single();

    if (insertError) {
      // If table doesn't exist, return a helpful message
      if (insertError.code === 'PGRST205' || insertError.code === '42P01' || insertError.message.includes('Could not find the table') || insertError.message.includes('does not exist')) {
        return NextResponse.json({
          success: false,
          error: 'Referral system not set up',
          details: 'The user_referrals table needs to be created in the database. Please run the SQL script: create-referral-tables.sql',
          sqlScript: 'create-referral-tables.sql',
          instructions: [
            '1. Go to your Supabase dashboard',
            '2. Navigate to SQL Editor',
            '3. Copy the contents of frontend/create-referral-tables.sql',
            '4. Paste and run the SQL script',
            '5. The referral system will be ready to use!'
          ]
        }, { status: 503 });
      } else if (insertError.code === '42501' || insertError.message.includes('permission denied') || insertError.message.includes('new row violates row-level security')) {
        return NextResponse.json({
          success: false,
          error: 'Permission denied',
          details: 'RLS policies may not be set up correctly. Please ensure you ran the complete SQL script including RLS policies.',
          errorCode: insertError.code,
          errorMessage: insertError.message,
          sqlScript: 'create-referral-tables.sql'
        }, { status: 500 });
      }
      return NextResponse.json({
        success: false,
        error: 'Failed to create referral code',
        details: insertError.message,
        code: insertError.code,
        hint: 'This might be an RLS policy issue. Check that the SQL script was run completely.'
      }, { status: 500 });
    }

    const referralLink = `${process.env.NEXT_PUBLIC_SITE_URL || 'https://www.debatepolitix.com'}/?ref=${referralCode}`;

      return NextResponse.json({
        success: true,
        referralCode: referralCode,
        referralLink: referralLink,
        referralCount: 0,
        message: 'Referral code created successfully'
      });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error',
      type: error instanceof Error ? error.constructor.name : typeof error
    }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    let userId: string | null = null;
    
    // First, try to get userId from query params (passed from frontend)
    const { searchParams } = new URL(request.url);
    const userIdFromQuery = searchParams.get('userId');
    
    if (userIdFromQuery) {
      userId = userIdFromQuery;
    } else {
      // Fallback: Try different Clerk auth methods in order of reliability
      try {
        // Method 1: Try getAuth with request (works with middleware)
        const { userId: authUserId } = getAuth(request);
        if (authUserId) {
          userId = authUserId;
        }
      } catch (getAuthError) {
        // Method 2: Try currentUser
        try {
          const user = await currentUser();
          if (user) {
            userId = user.id;
          }
        } catch (currentUserError) {
          // Method 3: Fallback to auth()
          try {
            const authResult = await auth();
            userId = authResult?.userId || null;
          } catch (authError) {
            // If all fail, userId remains null
          }
        }
      }
    }

    if (!userId) {
      return NextResponse.json({
        success: false,
        error: 'Authentication required',
        hint: 'Please ensure you are signed in and try again'
      }, { status: 401 });
    }

    // Get user's referral code and stats
    const { data: referral, error } = await supabase
      .from('user_referrals')
      .select('*')
      .eq('user_id', userId)
      .single();

    // Handle errors
    if (error) {
      // PGRST116 = no rows (this is okay, user doesn't have a code yet)
      if (error.code === 'PGRST116') {
        // This is fine - user doesn't have a referral code yet
        return NextResponse.json({
          success: true,
          hasReferralCode: false
        });
      } else if (error.code === 'PGRST205' || error.code === '42P01' || error.message.includes('Could not find the table') || error.message.includes('does not exist')) {
        return NextResponse.json({
          success: false,
          error: 'Referral system not set up',
          details: 'The user_referrals table needs to be created in the database. Please run the SQL script: create-referral-tables.sql',
          sqlScript: 'create-referral-tables.sql',
          hasReferralCode: false
        }, { status: 503 });
      } else if (error.code === '42501' || error.message.includes('permission denied') || error.message.includes('row-level security')) {
        return NextResponse.json({
          success: false,
          error: 'Permission denied',
          details: 'RLS policies may not be set up correctly. Please ensure you ran the complete SQL script including RLS policies.',
          errorCode: error.code,
          errorMessage: error.message,
          sqlScript: 'create-referral-tables.sql'
        }, { status: 500 });
      } else {
        // Return the actual error for debugging
        return NextResponse.json({
          success: false,
          error: 'Database error',
          details: error.message,
          errorCode: error.code,
          hint: 'This might be an RLS policy issue. Check that the SQL script was run completely.'
        }, { status: 500 });
      }
    }

    if (!referral) {
      // No referral code yet - they can create one via POST
      return NextResponse.json({
        success: true,
        hasReferralCode: false
      });
    }

    const referralLink = `${process.env.NEXT_PUBLIC_SITE_URL || 'https://www.debatepolitix.com'}/?ref=${referral.referral_code}`;

    return NextResponse.json({
      success: true,
      hasReferralCode: true,
      referralCode: referral.referral_code,
      referralLink: referralLink,
      referralCount: referral.referral_count || 0
    });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error',
      type: error instanceof Error ? error.constructor.name : typeof error
    }, { status: 500 });
  }
}


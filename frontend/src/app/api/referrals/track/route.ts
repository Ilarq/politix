import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getAuth } from '@clerk/nextjs/server';

export const dynamic = 'force-dynamic';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

// Track referral signups
export async function POST(request: NextRequest) {
  try {
    const authResult = await getAuth(request);
    const userId = authResult?.userId;

    if (!userId) {
      return NextResponse.json({
        success: false,
        error: 'Authentication required'
      }, { status: 401 });
    }

    const body = await request.json();
    const { referralCode } = body;

    if (!referralCode) {
      return NextResponse.json({
        success: false,
        error: 'Referral code is required'
      }, { status: 400 });
    }

    // Check if user already has a referral record (prevent self-referral)
    const { data: userReferral } = await supabase
      .from('user_referrals')
      .select('referral_code')
      .eq('user_id', userId)
      .single();

    // Prevent self-referral
    if (userReferral && userReferral.referral_code === referralCode) {
      return NextResponse.json({
        success: false,
        error: 'Cannot use your own referral code'
      }, { status: 400 });
    }

    // Check if user was already referred
    const { data: existingReferral } = await supabase
      .from('referral_signups')
      .select('id')
      .eq('user_id', userId)
      .single();

    if (existingReferral) {
      return NextResponse.json({
        success: false,
        error: 'User was already referred'
      }, { status: 400 });
    }

    // Get the referrer's user_id from the referral code
    const { data: referrerData, error: referrerError } = await supabase
      .from('user_referrals')
      .select('user_id')
      .eq('referral_code', referralCode)
      .single();

    if (referrerError || !referrerData) {
      return NextResponse.json({
        success: false,
        error: 'Invalid referral code'
      }, { status: 404 });
    }

    // Record the referral signup (use upsert to handle duplicates gracefully)
    const { error: insertError } = await supabase
      .from('referral_signups')
      .upsert({
        referrer_user_id: referrerData.user_id,
        user_id: userId,
        referral_code: referralCode,
        created_at: new Date().toISOString()
      }, {
        onConflict: 'user_id'
      });

    if (insertError) {
      // If table doesn't exist, return a helpful message
      if (insertError.code === 'PGRST205' || insertError.message.includes('Could not find the table')) {
        return NextResponse.json({
          success: false,
          error: 'Referral system not set up. Please run the setup SQL script first.',
          details: 'The referral_signups table needs to be created in the database.'
        }, { status: 503 });
      }
      return NextResponse.json({
        success: false,
        error: 'Failed to record referral',
        details: insertError.message
      }, { status: 500 });
    }

    // Increment referral count for the referrer
    const { error: updateError } = await supabase.rpc('increment_referral_count', {
      referral_code_param: referralCode
    });

    // If RPC doesn't exist, do it manually
    if (updateError) {
      const { data: currentReferral } = await supabase
        .from('user_referrals')
        .select('referral_count')
        .eq('referral_code', referralCode)
        .single();

      if (currentReferral) {
        await supabase
          .from('user_referrals')
          .update({ referral_count: (currentReferral.referral_count || 0) + 1 })
          .eq('referral_code', referralCode);
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Referral tracked successfully'
    });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}


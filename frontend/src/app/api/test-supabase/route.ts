import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

export async function GET() {
  try {
    // Check if Supabase is configured
    if (!supabase) {
      return NextResponse.json({ 
        success: false,
        message: 'Supabase not configured. Please add your Supabase URL and Anon Key to .env file',
        instructions: {
          step1: 'Go to your Supabase dashboard',
          step2: 'Copy your Project URL and Anon Key from Settings > API',
          step3: 'Update your .env file with the real values',
          step4: 'Redeploy your application'
        },
        timestamp: new Date().toISOString()
      })
    }

    // Test the connection and all tables
    const tests = await Promise.all([
      supabase.from('articles').select('count').limit(1),
      supabase.from('votes').select('count').limit(1),
      supabase.from('comments').select('count').limit(1),
      supabase.from('comment_votes').select('count').limit(1),
      supabase.from('discussions').select('count').limit(1)
    ])

    const results = {
      articles: tests[0].error ? tests[0].error.message : 'OK',
      votes: tests[1].error ? tests[1].error.message : 'OK',
      comments: tests[2].error ? tests[2].error.message : 'OK',
      comment_votes: tests[3].error ? tests[3].error.message : 'OK',
      discussions: tests[4].error ? tests[4].error.message : 'OK'
    }

    const hasErrors = Object.values(results).some(result => result !== 'OK')

    return NextResponse.json({ 
      success: !hasErrors,
      message: hasErrors ? 'Some tables have issues' : 'All Supabase tables connected successfully!',
      results,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to connect to Supabase',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
}

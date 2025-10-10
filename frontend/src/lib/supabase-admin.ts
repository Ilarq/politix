import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

// Only create client if we have valid credentials
export const supabase = (supabaseUrl && supabaseAnonKey && 
  supabaseUrl.startsWith('https://') && 
  !supabaseUrl.includes('your-supabase-url-here') &&
  !supabaseAnonKey.includes('your-supabase-anon-key-here'))
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null

// Service role client for API routes (bypasses RLS)
export const supabaseAdmin = (supabaseUrl && supabaseServiceKey && 
  supabaseUrl.startsWith('https://') && 
  !supabaseUrl.includes('your-supabase-url-here') &&
  !supabaseServiceKey.includes('your-supabase-service-key-here'))
  ? createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    })
  : null

// Database types
export interface Article {
  id: string
  title: string
  content?: string
  source?: string
  url?: string
  published_at?: string
  created_at?: string
  updated_at?: string
}

export interface Vote {
  id: string
  article_id: string
  user_id: string
  vote_type: number
  created_at?: string
  updated_at?: string
}

export interface Comment {
  id: string
  article_id: string
  user_id: string
  content: string
  parent_id?: string
  created_at?: string
  updated_at?: string
}

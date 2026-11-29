import { createClient } from '@supabase/supabase-js';

// Only the public anon key belongs here. RLS in supabase/migrations decides what each user may do.
const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (typeof url !== 'string' || typeof anonKey !== 'string' || !url || !anonKey) {
  throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. Copy web/.env.example to web/.env.local.');
}

export const supabase = createClient(url, anonKey);

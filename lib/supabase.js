import { createClient } from '@supabase/supabase-js';
import { SCHEMA } from './config';

// Server-only. Never import this into a client component.
export function db() {
  return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    db: { schema: SCHEMA },
    auth: { persistSession: false, autoRefreshToken: false },
    // Next.js may otherwise keep an answer and give it again later, which would show an old score.
    global: { fetch: (url, init) => fetch(url, { ...init, cache: 'no-store' }) },
  });
}

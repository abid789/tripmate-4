import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseAnonKey &&
  supabaseUrl.startsWith('https://') &&
  !supabaseUrl.includes('your_project') &&
  !supabaseAnonKey.includes('your_anon')
);

let clientInstance: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!clientInstance) {
    clientInstance = createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      },
      realtime: {
        params: {
          eventsPerSecond: 10
        }
      }
    });
  }
  return clientInstance;
}

/**
 * Ensure the current device holds a real authenticated Supabase session.
 * Uses Anonymous Sign-In so all 4 friends (Abid, Fardin, Neha, Mimma) get
 * instant zero-password JWT sessions enforced by PostgreSQL Row Level Security.
 */
export async function ensureSupabaseSession(): Promise<User | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;

  const { data: existing } = await sb.auth.getSession();
  if (existing.session?.user) {
    return existing.session.user;
  }

  const { data, error } = await sb.auth.signInAnonymously();
  if (error) {
    throw error;
  }
  return data.user;
}

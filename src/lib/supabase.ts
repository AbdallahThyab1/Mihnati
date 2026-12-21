import 'react-native-url-polyfill/auto';
import storage from './session';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  '';

export const configured = Boolean(supabaseUrl && supabaseAnonKey);
export const supabase = createClient(
  configured ? supabaseUrl : 'http://127.0.0.1:54321',
  configured ? supabaseAnonKey : 'unconfigured',
  {
    global: configured ? {} : {
      fetch: async () => {
        throw new Error('Missing configuration');
      },
    },
    auth: {
      storage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: typeof document !== 'undefined',
      flowType: 'pkce',
    },
  },
);

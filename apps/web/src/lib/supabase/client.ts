'use client';

import {
  createBrowserClient,
} from '@supabase/ssr';
import {
  requireSupabaseConfig,
} from './config';

export function createClient() {
  const {
    key, url,
  } = requireSupabaseConfig();

  return createBrowserClient(url, key);
}

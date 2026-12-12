import { createClient } from '@supabase/supabase-js';

let authClient: ReturnType<typeof createClient> | undefined;
let adminClient: ReturnType<typeof createClient> | undefined;

function required(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required.`);
  return value;
}

export function getSupabaseAuthClient() {
  authClient ??= createClient(
    required('OSHUB_SUPABASE_URL'),
    required('OSHUB_SUPABASE_PUBLISHABLE_KEY'),
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  return authClient;
}

export function getSupabaseAdminClient() {
  adminClient ??= createClient(
    required('OSHUB_SUPABASE_URL'),
    required('OSHUB_SUPABASE_SECRET_KEY'),
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  return adminClient;
}

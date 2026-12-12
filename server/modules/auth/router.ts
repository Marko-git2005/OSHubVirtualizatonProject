import { Router, json } from 'express';
import { requireAuth } from './middleware.js';
import { getSupabaseAdminClient } from './supabase.js';

export const authRouter = Router();
authRouter.use(requireAuth);

authRouter.get('/me', async (request, response) => {
  const user = request.authUser!;
  const admin = getSupabaseAdminClient();
  const [{ data: profile, error: profileError }, { data: roles, error: rolesError }] = await Promise.all([
    admin.from('profiles').select('id, display_name, created_at, updated_at').eq('id', user.id).single(),
    admin.from('user_roles').select('role').eq('user_id', user.id),
  ]);

  if (profileError || rolesError) {
    console.error('Could not load authenticated profile:', profileError?.message ?? rolesError?.message);
    response.status(503).json({ error: 'Could not load your OSHub profile.' });
    return;
  }

  response.json({ user: { id: user.id, email: user.email }, profile, roles: roles.map(({ role }) => role) });
});

authRouter.patch('/profile', json({ limit: '1kb' }), async (request, response) => {
  const displayName = request.body?.displayName;
  if (typeof displayName !== 'string' || displayName.trim().length > 80) {
    response.status(400).json({ error: 'Display name must be at most 80 characters.' });
    return;
  }

  const { data, error } = await getSupabaseAdminClient()
    .from('profiles')
    // Database types will be generated once the Supabase CLI is linked.
    .update({ display_name: displayName.trim() } as never)
    .eq('id', request.authUser!.id)
    .select('id, display_name, created_at, updated_at')
    .single();

  if (error) {
    console.error('Could not update authenticated profile:', error.message);
    response.status(503).json({ error: 'Could not update your profile.' });
    return;
  }
  response.json(data);
});

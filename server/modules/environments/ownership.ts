import { getSupabaseAdminClient } from '../auth/supabase.js';

const admin = () => getSupabaseAdminClient();

export async function accessibleLabIds(userId: string) {
  const { data, error } = await admin().from('lab_ownership').select('lab_id')
    .eq('user_id', userId).eq('ownership', 'owner');
  if (error) throw error;
  const records = (data ?? []) as unknown as Array<{ lab_id: string }>;
  return new Set(records.map((record) => record.lab_id));
}

export async function canAccessLab(userId: string, labId: string) {
  const { data, error } = await admin().from('lab_ownership').select('lab_id')
    .eq('lab_id', labId).eq('user_id', userId).eq('ownership', 'owner').maybeSingle();
  if (error) throw error;
  return data !== null;
}

export async function allocateLab(userId: string, template: string, name: string) {
  const { data, error } = await admin().rpc('allocate_lab', {
    owner_id: userId,
    lab_template: template,
    lab_name: name,
  } as never);
  if (error) throw error;
  if (typeof data !== 'string') throw new Error('Supabase did not return a lab ID.');
  return data;
}

export async function canStartLab(userId: string, labId: string) {
  const { data, error } = await admin().rpc('can_start_lab', {
    actor_id: userId,
    target_lab_id: labId,
  } as never);
  if (error) throw error;
  return data === true;
}

export async function updateLabStatus(labId: string, status: 'created' | 'running' | 'stopped' | 'error') {
  const { error } = await admin().from('labs').update({ status } as never).eq('id', labId);
  if (error) throw error;
}

export async function removeLabRecord(labId: string) {
  const { error } = await admin().from('labs').delete().eq('id', labId);
  if (error) throw error;
}

export async function recordLabActivity(userId: string, labId: string | null, action: string) {
  const { error } = await admin().from('activity_logs').insert({
    user_id: userId,
    lab_id: labId,
    action,
  } as never);
  if (error) throw error;
}

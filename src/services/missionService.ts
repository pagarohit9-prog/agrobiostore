import { supabase } from '@/lib/supabase';
import {
  MISSIONS_KEY_PREFIX,
  createLocalId,
  readLocalList,
  writeLocalList,
} from '@/lib/localDatabase';
import type { MissionRecord, MissionStatus } from '@/types/mission';

function requireSupabase() {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi. Periksa file .env.');
  return supabase;
}

const localMissionsKey = (userId: string) => `${MISSIONS_KEY_PREFIX}${userId}`;

// SELECT: mengambil misi milik user aktif. Tanpa Supabase, data disimpan permanen di AsyncStorage.
export async function getMyMissions(userId: string): Promise<MissionRecord[]> {
  if (!supabase) {
    const items = await readLocalList<MissionRecord>(localMissionsKey(userId));
    return [...items].sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  const client = requireSupabase();
  const { data, error } = await client
    .from('missions')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as MissionRecord[];
}

// INSERT: user_id berasal dari user yang sedang terautentikasi.
export async function createMission(userId: string, title: string, rewardPoints = 100): Promise<MissionRecord> {
  if (!supabase) {
    const mission: MissionRecord = {
      id: createLocalId('msn'),
      title: title.trim(),
      reward_points: rewardPoints,
      user_id: userId,
      status: 'pending',
      created_at: new Date().toISOString(),
    };
    const current = await readLocalList<MissionRecord>(localMissionsKey(userId));
    await writeLocalList(localMissionsKey(userId), [mission, ...current]);
    return mission;
  }

  const client = requireSupabase();
  const { data, error } = await client
    .from('missions')
    .insert({
      title: title.trim(),
      reward_points: rewardPoints,
      user_id: userId,
      status: 'pending',
    })
    .select('*')
    .single();

  if (error) throw error;
  return data as MissionRecord;
}

// UPDATE: ubah status misi (pending/completed).
export async function updateMyMissionStatus(
  missionId: string,
  userId: string,
  status: MissionStatus,
): Promise<MissionRecord> {
  if (!supabase) {
    const key = localMissionsKey(userId);
    const current = await readLocalList<MissionRecord>(key);
    const target = current.find(mission => mission.id === missionId);
    if (!target) throw new Error('Misi tidak ditemukan pada penyimpanan lokal.');
    const updated: MissionRecord = { ...target, status };
    await writeLocalList(key, current.map(mission => (mission.id === missionId ? updated : mission)));
    return updated;
  }

  const client = requireSupabase();
  const { data, error } = await client
    .from('missions')
    .update({ status })
    .eq('id', missionId)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error) throw error;
  return data as MissionRecord;
}

// DELETE: menghapus misi milik user aktif.
export async function deleteMyMission(missionId: string, userId: string): Promise<void> {
  if (!supabase) {
    const key = localMissionsKey(userId);
    const current = await readLocalList<MissionRecord>(key);
    await writeLocalList(key, current.filter(mission => mission.id !== missionId));
    return;
  }

  const client = requireSupabase();
  const { error } = await client
    .from('missions')
    .delete()
    .eq('id', missionId)
    .eq('user_id', userId);

  if (error) throw error;
}

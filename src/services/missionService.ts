import { File } from 'expo-file-system';
import { supabase } from '@/lib/supabase';
import type { MissionEvidenceDraft, MissionRecord, MissionStatus } from '@/types/mission';

const EVIDENCE_BUCKET = 'mission-evidence';
const MAX_EVIDENCE_SIZE = 10 * 1024 * 1024;

function requireSupabase() {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi. Periksa file .env.');
  return supabase;
}

function safeFileName(name: string) {
  return name.trim().replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100) || 'dokumen';
}

async function uploadEvidenceFile(
  client: NonNullable<typeof supabase>,
  uri: string,
  path: string,
  contentType: string,
): Promise<void> {
  const file = new File(uri);
  if (!file.exists) throw new Error('File yang dipilih tidak dapat dibaca oleh aplikasi. Pilih ulang file tersebut.');
  if (file.size != null && file.size > MAX_EVIDENCE_SIZE) {
    throw new Error('Ukuran lampiran maksimal 10 MB.');
  }

  const bytes = await file.arrayBuffer();
  const { error } = await client.storage
    .from(EVIDENCE_BUCKET)
    .upload(path, bytes, { contentType, upsert: false });

  if (error) throw error;
}

async function addSignedEvidenceUrls(
  client: NonNullable<typeof supabase>,
  mission: MissionRecord,
): Promise<MissionRecord> {
  const getUrl = async (path?: string | null): Promise<string | null> => {
    if (!path) return null;
    try {
      const { data, error } = await client.storage.from(EVIDENCE_BUCKET).createSignedUrl(path, 60 * 60);
      return error ? null : data?.signedUrl ?? null;
    } catch {
      return null;
    }
  };

  const [photoUrl, documentUrl] = await Promise.all([
    getUrl(mission.photo_path),
    getUrl(mission.document_path),
  ]);

  return { ...mission, photo_url: photoUrl, document_url: documentUrl };
}

// SELECT: mengambil misi milik user aktif beserta URL sementara untuk bukti kegiatan.
export async function getMyMissions(userId: string): Promise<MissionRecord[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('missions')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return Promise.all((data ?? []).map(row => addSignedEvidenceUrls(client, row as MissionRecord)));
}

// INSERT: simpan agenda dan bukti kegiatan (lokasi/foto/dokumen) milik user aktif.
export async function createMission(
  userId: string,
  title: string,
  rewardPoints = 100,
  evidence?: MissionEvidenceDraft,
): Promise<MissionRecord> {
  const client = requireSupabase();
  const folder = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const uploadedPaths: string[] = [];

  let photoPath: string | null = null;
  let documentPath: string | null = null;

  try {
    if (evidence?.photoUri) {
      photoPath = `${folder}/kondisi-tanaman.jpg`;
      await uploadEvidenceFile(client, evidence.photoUri, photoPath, 'image/jpeg');
      uploadedPaths.push(photoPath);
    }

    if (evidence?.document) {
      const extension = evidence.document.name.includes('.')
        ? evidence.document.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()
        : 'file';
      documentPath = `${folder}/${safeFileName(evidence.document.name || `dokumen.${extension || 'file'}`)}`;
      await uploadEvidenceFile(
        client,
        evidence.document.uri,
        documentPath,
        evidence.document.mimeType || 'application/octet-stream',
      );
      uploadedPaths.push(documentPath);
    }

    const { data, error } = await client
      .from('missions')
      .insert({
        title: title.trim(),
        reward_points: rewardPoints,
        user_id: userId,
        status: 'pending',
        location_lat: evidence?.location?.latitude ?? null,
        location_lng: evidence?.location?.longitude ?? null,
        location_label: evidence?.location?.label ?? null,
        photo_path: photoPath,
        document_path: documentPath,
        document_name: evidence?.document?.name ?? null,
        document_mime_type: evidence?.document?.mimeType ?? null,
        document_size: evidence?.document?.size ?? null,
      })
      .select('*')
      .single();

    if (error) throw error;
    return addSignedEvidenceUrls(client, data as MissionRecord);
  } catch (error) {
    if (uploadedPaths.length) {
      await client.storage.from(EVIDENCE_BUCKET).remove(uploadedPaths);
    }
    throw error;
  }
}

// UPDATE: ubah status misi (pending/completed).
export async function updateMyMissionStatus(
  missionId: string,
  userId: string,
  status: MissionStatus,
): Promise<MissionRecord> {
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

// DELETE: hapus misi dan file bukti milik user aktif.
export async function deleteMyMission(missionId: string, userId: string): Promise<void> {
  const client = requireSupabase();
  const { data: existing, error: lookupError } = await client
    .from('missions')
    .select('photo_path, document_path')
    .eq('id', missionId)
    .eq('user_id', userId)
    .single();

  if (lookupError) throw lookupError;

  const { error } = await client
    .from('missions')
    .delete()
    .eq('id', missionId)
    .eq('user_id', userId);

  if (error) throw error;

  const paths = [existing?.photo_path, existing?.document_path].filter((path): path is string => Boolean(path));
  if (paths.length) {
    // Penghapusan file dilakukan setelah row berhasil dihapus; kegagalan cleanup tidak membatalkan DELETE misi.
    await client.storage.from(EVIDENCE_BUCKET).remove(paths);
  }
}

export type MissionStatus = 'pending' | 'completed';

export interface MissionEvidenceDraft {
  location?: {
    latitude: number;
    longitude: number;
    label: string;
  } | null;
  photoUri?: string | null;
  document?: {
    uri: string;
    name: string;
    mimeType?: string | null;
    size?: number | null;
  } | null;
}

export interface MissionRecord {
  id: string;
  title: string;
  reward_points: number;
  user_id: string;
  status: MissionStatus;
  created_at: string;
  location_lat?: number | null;
  location_lng?: number | null;
  location_label?: string | null;
  photo_path?: string | null;
  photo_url?: string | null;
  document_path?: string | null;
  document_url?: string | null;
  document_name?: string | null;
  document_mime_type?: string | null;
  document_size?: number | null;
}

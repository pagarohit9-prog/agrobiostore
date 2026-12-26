import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { AppNotification, CreateNotificationInput } from '@/types/notification';

export async function fetchNotifications(limit = 50): Promise<AppNotification[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []) as AppNotification[];
}

export async function createNotification(input: CreateNotificationInput): Promise<AppNotification> {
  if (!supabase) throw new Error('Layanan notifikasi belum terhubung.');
  const { data, error } = await supabase
    .from('notifications')
    .insert({
      title: input.title.trim(),
      body: input.body.trim(),
      target_screen: input.targetScreen || '/',
      audience: input.audience,
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as AppNotification;
}

export function subscribeToNotifications(
  onInsert: (notification: AppNotification) => void,
  onStatus?: (status: string) => void,
): () => void {
  if (!supabase) return () => undefined;
  const channel: RealtimeChannel = supabase
    .channel('agrobiostore-notifications')
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'notifications' },
      payload => {
        const row = payload.new as AppNotification;
        if (row && row.id) onInsert(row);
      },
    )
    .subscribe(status => onStatus?.(status));

  return () => {
    void supabase?.removeChannel(channel);
  };
}

export async function registerPushTokenForUser(
  token: string,
  platform: string,
  deviceName?: string,
): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.rpc('register_push_token', {
    p_token: token,
    p_platform: platform,
    p_device_name: deviceName ?? null,
  });
  if (error) throw new Error(error.message);
}

export interface NotificationLogEntry {
  id: string;
  source: 'foreground' | 'tap' | 'cold-start';
  title: string;
  body: string;
  data: Record<string, unknown>;
  targetScreen: string;
  timestamp: string;
}

export interface ScheduledNotificationItem {
  id: string;
  title: string;
  body: string;
}

export interface PushRegistrationResult {
  token: string | null;
  errorReason?: string;
}

export type NotificationAudience = 'all' | 'user' | 'admin';

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  target_screen: string;
  audience: NotificationAudience;
  user_id: string | null;
  data: Record<string, unknown> | null;
  created_by: string | null;
  created_at: string;
}

export interface CreateNotificationInput {
  title: string;
  body: string;
  targetScreen: string;
  audience: NotificationAudience;
}

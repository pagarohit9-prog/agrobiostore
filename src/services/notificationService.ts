import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';

// Tampilkan banner dan suara ketika notifikasi diterima saat aplikasi aktif.
if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function configureNotificationChannel(): Promise<void> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Notifikasi AgrobioStore',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#246B45',
      sound: 'default',
    });
  }
}

export async function scheduleLocalReminder(
  title: string,
  body: string,
  seconds: number,
  data: Record<string, unknown> = { screen: '/notifications', source: 'local-reminder' },
): Promise<string> {
  return Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: 'default',
      data,
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, channelId: 'default' },
  });
}

export async function cancelScheduledReminder(notificationId: string): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(notificationId);
}

export async function registerForPushNotifications(): Promise<string> {
  if (!Device.isDevice) {
    throw new Error('Token push jarak jauh memerlukan perangkat fisik. Jalankan aplikasi di HP, bukan emulator/web.');
  }

  await configureNotificationChannel();
  const current = await Notifications.getPermissionsAsync();
  let status = current.status;
  if (status !== 'granted') {
    const requested = await Notifications.requestPermissionsAsync();
    status = requested.status;
  }
  if (status !== 'granted') {
    throw new Error('Izin notifikasi belum diberikan. Aktifkan izin AgrobioStore melalui pengaturan perangkat.');
  }

  const projectId =
    Constants.easConfig?.projectId ??
    Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) {
    throw new Error('EAS projectId belum tersedia. Konfigurasikan projectId pada app.json sebelum meminta Expo Push Token.');
  }

  const token = await Notifications.getExpoPushTokenAsync({ projectId });
  return token.data;
}

export async function sendAgroNotification(title: string, body: string, data: Record<string, unknown>): Promise<void> {
  const permission = await Notifications.getPermissionsAsync();
  if (permission.status !== 'granted') return;
  await Notifications.scheduleNotificationAsync({
    content: { title, body, sound: 'default', data },
    trigger: null,
  });
}

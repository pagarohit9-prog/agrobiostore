import { useEffect, useRef } from 'react';
import { ActivityIndicator, Platform, Text, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import { COLORS } from '@/constants/styles';
import * as Notifications from 'expo-notifications';
import { configureNotificationChannel } from '@/services/notificationService';

function RootNavigator() {
  const { user, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const firstSegment = segments[0] as string | undefined;
  const inAuthGroup = firstSegment === '(auth)';
  const pendingNotificationRoute = useRef<string | null>(null);

  useEffect(() => {
    // expo-notifications hanya didukung penuh di Android/iOS, bukan web.
    if (Platform.OS === 'web') return;
    void configureNotificationChannel();

    const routeFromNotification = (data: unknown) => {
      if (!data || typeof data !== 'object') return;
      const screen = (data as { screen?: unknown }).screen;
      // Batasi tujuan agar payload eksternal tidak dapat membuka route sembarang.
      const allowedRoutes = ['/', '/weather', '/cart', '/secure-vault', '/notifications'];
      if (typeof screen === 'string' && allowedRoutes.includes(screen)) {
        if (isLoading || !user) {
          pendingNotificationRoute.current = screen;
          return;
        }
        router.push(screen as '/' | '/weather' | '/cart' | '/secure-vault' | '/notifications');
      }
    };

    const receivedSubscription = Notifications.addNotificationReceivedListener((notification) => {
      // Listener ini menangani notifikasi yang tiba saat aplikasi sedang aktif.
      console.log('AgrobioStore foreground notification:', notification.request.content.data);
    });
    const responseSubscription = Notifications.addNotificationResponseReceivedListener((response) => {
      routeFromNotification(response.notification.request.content.data);
    });
    void Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) routeFromNotification(response.notification.request.content.data);
    });

    return () => {
      receivedSubscription.remove();
      responseSubscription.remove();
    };
  }, [router, user, isLoading]);

  useEffect(() => {
    if (isLoading || !user || !pendingNotificationRoute.current) return;
    const destination = pendingNotificationRoute.current;
    pendingNotificationRoute.current = null;
    router.push(destination as '/' | '/weather' | '/cart' | '/secure-vault' | '/notifications');
  }, [user, isLoading, router]);

  useEffect(() => {
    if (isLoading) return;

    if (!user && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (user && inAuthGroup) {
      router.replace('/');
    }
  }, [user, isLoading, inAuthGroup, router]);

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.cream, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={COLORS.green} />
        <Text style={{ color: COLORS.muted, marginTop: 12 }}>Memulihkan sesi AgrobioStore...</Text>
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: COLORS.cream } }}>
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(app)" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <CartProvider>
        <RootNavigator />
      </CartProvider>
    </AuthProvider>
  );
}

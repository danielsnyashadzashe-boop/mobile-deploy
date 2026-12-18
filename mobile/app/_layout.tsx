import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Manrope_600SemiBold } from '@expo-google-fonts/manrope/600SemiBold';
import { Manrope_700Bold } from '@expo-google-fonts/manrope/700Bold';
import { Manrope_800ExtraBold } from '@expo-google-fonts/manrope/800ExtraBold';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import '../src/lib/typography';
import { AuthProvider } from '../contexts/AuthContext';
import { LanguageProvider } from '../src/i18n';
import { GuardProvider } from '../contexts/GuardContext';
import { NotificationProvider } from '../contexts/NotificationContext';
import '../global.css';

// Configure foreground notification handler — only runs if native module is present
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const Notifications = require('expo-notifications');
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
} catch {
  // Native module not available in this build — will work after rebuild
}


export default function RootLayout() {
  const [loaded] = useFonts({
    'Nunito-Regular': require('../assets/fonts/Nunito-Regular.ttf'),
    'Nunito-Medium': require('../assets/fonts/Nunito-Medium.ttf'),
    'Nunito-SemiBold': require('../assets/fonts/Nunito-SemiBold.ttf'),
    'Nunito-Bold': require('../assets/fonts/Nunito-Bold.ttf'),
    'Manrope-SemiBold': Manrope_600SemiBold,
    'Manrope-Bold': Manrope_700Bold,
    'Manrope-ExtraBold': Manrope_800ExtraBold,
  });

  useEffect(() => {
    if (Platform.OS === 'web') {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Nunito:wght@400;500;600;700&family=Manrope:wght@600;700;800&display=swap';
      document.head.appendChild(link);
    }
  }, []);

  if (!loaded && Platform.OS !== 'web') {
    return null;
  }

  return (
    <LanguageProvider>
    <AuthProvider>
      <GuardProvider>
        <NotificationProvider>
          <SafeAreaProvider>
            <StatusBar style="dark" backgroundColor="#ffffff" translucent={false} />
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="index" />
              <Stack.Screen name="(auth)" />
              <Stack.Screen name="(tabs)" />
              <Stack.Screen
                name="notifications"
                options={{ headerShown: false, presentation: 'card' }}
              />
              <Stack.Screen
                name="training"
                options={{ headerShown: false, presentation: 'card' }}
              />
              <Stack.Screen
                name="tip-activity"
                options={{ headerShown: false, presentation: 'card' }}
              />
            </Stack>
          </SafeAreaProvider>
        </NotificationProvider>
      </GuardProvider>
    </AuthProvider>
    </LanguageProvider>
  );
}

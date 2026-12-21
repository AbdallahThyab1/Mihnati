import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as NativeSplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  Cairo_400Regular,
  Cairo_500Medium,
  Cairo_600SemiBold,
  Cairo_700Bold,
  useFonts,
} from '@expo-google-fonts/cairo';

import { Shell, useUI } from '../features/ui';
import { AuthProvider } from '@/src/context/AuthContext';

// Keep native Expo splash visible until fonts are ready
void NativeSplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Cairo_400Regular,
    Cairo_500Medium,
    Cairo_600SemiBold,
    Cairo_700Bold,
  });

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <Shell>
        <Navigation />
      </Shell>
    </SafeAreaProvider>
  );
}
function Navigation() {
  const { c, isDark } = useUI();
  useEffect(() => {
    void NativeSplashScreen.hideAsync();
  }, []);
  return (
    <AuthProvider>
      <View style={styles.root}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: {
              backgroundColor: c.bg,
            },
          }}
        >
          <Stack.Screen name='(tabs)' />
          <Stack.Screen name='profile/[id]' />
          <Stack.Screen name='booking/[craftsmanId]' />
          <Stack.Screen name='bookings' />
          <Stack.Screen name='bookings/[id]' />
          <Stack.Screen name='reviews' />
          <Stack.Screen name='reviews/[id]' />
          <Stack.Screen name='services' />
          <Stack.Screen name='services/explore' />
          <Stack.Screen name='services/[id]' />
          <Stack.Screen name='join' />
          <Stack.Screen name='+not-found' />
        </Stack>

        <StatusBar style={isDark ? 'light' : 'dark'} />
      </View>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});

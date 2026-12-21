import { Platform } from 'react-native';
export function authRedirect() {
  if (Platform.OS !== 'web') return 'mihnati://account';
  return (process.env.EXPO_PUBLIC_SITE_URL || window.location.origin).replace(/\/$/, '') +
    '/account';
}

import SplashScreen from '@/component/SplashScreen';
import { SessionProvider, useSession } from '@/context/SessionContext';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '../../global.css';

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 20_000 }, mutations: { retry: false } } });
function Routes() {
  const session = useSession();
  if (session.phase === 'loading') return <SplashScreen />;
  return <Stack screenOptions={{ headerShown: false }}>
    <Stack.Protected guard={session.phase !== 'signedIn'}><Stack.Screen name="index" /></Stack.Protected>
    <Stack.Protected guard={session.phase === 'signedIn'}><Stack.Screen name="workspace" /></Stack.Protected>
    <Stack.Screen name="callback" />
    <Stack.Screen name="signout" />
  </Stack>;
}
export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [loaded, error] = useFonts({
    'ES Klarheit': require('@/assets/fonts/ESKlarheitGrotesk-Rg-TRIAL-BF6618a7002c70f.otf'),
    'ES Klarheit Medium': require('@/assets/fonts/ESKlarheitGrotesk-Smbd-TRIAL-BF6618a70009538.otf'),
    'ES Klarheit Bold': require('@/assets/fonts/ESKlarheitGrotesk-Bd-TRIAL-BF6618a70049644.otf'),
  });
  return <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
    <SafeAreaProvider><QueryClientProvider client={queryClient}><SessionProvider>
      {loaded || error ? <Routes /> : <SplashScreen />}
    </SessionProvider></QueryClientProvider></SafeAreaProvider>
  </ThemeProvider>;
}

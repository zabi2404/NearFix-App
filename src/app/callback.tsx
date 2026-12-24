import { Redirect } from 'expo-router';
import { useSession } from '@/context/SessionContext';
import SplashScreen from '@/component/SplashScreen';
import { useEffect } from 'react';
export default function Callback() {
  const { phase, refresh } = useSession();
  useEffect(() => { void refresh(); }, [refresh]);
  if (phase === 'loading') return <SplashScreen />;
  return <Redirect href={phase === 'signedIn' ? '/workspace' : '/'} />;
}

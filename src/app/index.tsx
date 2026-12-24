import Button from "@/component/common/Button";
import { ShieldCheck } from "lucide-react-native";
import {
  Image,
  ImageBackground,
  Text,
  View,
  useColorScheme,
} from "react-native";
import { useState } from "react";
import { useSession } from "@/context/SessionContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function Index() {
  const isDark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();

  const { login, refresh, logout, phase, error: sessionError } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const handleGoogle = async () => {
    if (busy || phase === 'unconfigured') return;
    setBusy(true); setError(null);
    try { await login(); } catch (failure) { setError(failure instanceof Error ? failure.message : 'Sign-in failed.'); }
    finally { setBusy(false); }
  };

  return (
    <View className="flex-1 bg-background dark:bg-slate-950">
      {/* Hero */}
      <ImageBackground
        source={require("@/assets/images/login-hero.jpg")}
        className="flex-1 justify-between"
        resizeMode="cover"
      >
        <View className="absolute inset-0 bg-slate-950/55" />

        <View
          className="px-6 flex-row items-center"
          style={{ paddingTop: insets.top + 16 }}
        >
          <Image
            source={require("@/assets/images/logo.png")}
            className="h-8 w-8"
            style={{ width: 32, height: 32 }}
          />
          <Text className="font-klarheit-medium text-[22px] text-white">
            Near<Text className="text-primary-light">Fix</Text>
          </Text>
        </View>

        <View className="px-6 pb-12">
          <Text className="font-klarheit-medium text-[38px] leading-[42px] text-white">
            Make room for
          </Text>
          <Text className="font-klarheit-medium text-[38px] leading-[42px] text-primary-light">
            better days.
          </Text>
          <Text className="mt-3 font-klarheit text-[15px] leading-[22px] text-white/80">
            Book reliable local help and spend your time on the things that
            matter more.
          </Text>
        </View>
      </ImageBackground>

      {/* Bottom sheet */}
      <View
        className="-mt-7 rounded-t-[28px] bg-background px-6 pt-7 dark:bg-slate-950"
        style={{ paddingBottom: Math.max(insets.bottom, 16) + 8 }}
      >
        <Text className="font-klarheit-medium text-[26px] text-text dark:text-white">
          Welcome to Near<Text className="text-primary">Fix</Text>
        </Text>
        <Text className="mt-1 font-klarheit text-[15px] text-slate-500 dark:text-slate-400">
          Sign in to continue to your account
        </Text>

        <View className="mt-6">
          <Button disabled={busy || phase === "unconfigured"} onPress={handleGoogle}>
            <Image
              source={require("@/assets/images/google.svg.webp")}
              className="h-5 w-5"
              style={{ width: 20, height: 20 }}
            />
            <Text className="font-klarheit-medium text-base text-slate-900 dark:text-slate-50">
              {busy ? "Signing in…" : "Continue with Google"}
            </Text>
          </Button>

          {phase === 'unconfigured' && <Text className="mt-4 text-sm text-amber-700 dark:text-amber-300">Developer setup: copy amplify_outputs.json from the deployed NearFix web backend and restart Expo.</Text>}
          {(error || sessionError) && <Text accessibilityRole="alert" className="mt-4 text-sm text-red-600 dark:text-red-300">{error || sessionError}</Text>}
          {phase === 'error' && <View className="mt-3 gap-2"><Button onPress={() => void refresh()}><Text>Retry session</Text></Button><Button onPress={() => void logout().catch((e) => setError(String(e)))}><Text>Sign out</Text></Button></View>}
          <Text className="mt-4 text-center text-xs text-slate-500">Phone sign-in is not available yet.</Text>
        </View>

        <View className="mt-5 flex-row items-center justify-center gap-1.5">
          <ShieldCheck size={14} color={isDark ? "#94A3B8" : "#64748B"} />
          <Text className="font-klarheit text-[13px] text-slate-500 dark:text-slate-400">
            Secure authentication
          </Text>
        </View>
      </View>
    </View>
  );
}

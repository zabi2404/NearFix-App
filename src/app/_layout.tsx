import SplashScreen from "@/component/SplashScreen";
import { useFonts } from "expo-font";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { useEffect, useState } from "react";
import { useColorScheme } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import "../../global.css";
export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [showSplash, setShowSplash] = useState(true);
  const [fontsLoaded] = useFonts({
    "ES Klarheit": require("@/assets/fonts/ESKlarheitGrotesk-Rg-TRIAL-BF6618a7002c70f.otf"),
    "ES Klarheit Medium": require("@/assets/fonts/ESKlarheitGrotesk-Smbd-TRIAL-BF6618a70009538.otf"),
    "ES Klarheit Bold": require("@/assets/fonts/ESKlarheitGrotesk-Bd-TRIAL-BF6618a70049644.otf"),
  });
  useEffect(() => {
    const timer = setTimeout(() => {
      setShowSplash(false);
    }, 2000);

    return () => clearTimeout(timer);
  }, []);

  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <SafeAreaProvider>
        {showSplash ? (
          <SplashScreen />
        ) : (
          <Stack
            screenOptions={{
              headerShown: false,
            }}
          />
        )}
      </SafeAreaProvider>
    </ThemeProvider>
  );
}

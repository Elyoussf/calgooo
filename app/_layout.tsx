// app/_layout.tsx
import { ThemeProvider, useTheme } from '@/theme';
import { Stack, usePathname } from 'expo-router'; // + usePathname
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

function WithStatusBar() {
  const { isDark, colors } = useTheme();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();

  // Color the status-bar spacer based on route
  const topBg =
    pathname === '/onboarding' ? colors.surface : colors.bg;

  return (
    <>
      <StatusBar translucent style={isDark ? 'light' : 'dark'} />
      {/* one global spacer; route-aware background */}
      <View style={{ height: insets.top, backgroundColor: topBg }} />

      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="(tabs)" />
      </Stack>
    </>
  );
}

export default function Root() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <View style={{ flex: 1 }}>
          <WithStatusBar />
        </View>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

import FloatingThemeToggle from '@/components/FloatingThemeToggle';
import { useTheme } from '@/theme';
import Feather from '@expo/vector-icons/Feather';
import { Tabs } from 'expo-router';
import { View } from 'react-native';

export default function TabsLayout() {
  const { colors, spacing } = useTheme();

  const iconMap: Record<string, keyof typeof Feather.glyphMap> = {
    home: 'home',
    profile: 'user',
    streaks: 'trending-up',
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Tabs
        initialRouteName="home"
        screenOptions={({ route }) => ({
          headerShown: false,
          sceneStyle: { backgroundColor: colors.bg },
          tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.muted,
          tabBarLabelStyle: { fontSize: 12 },
          tabBarIcon: ({ color, size }) => (
            <Feather name={iconMap[route.name] ?? 'circle'} color={color} size={size ?? 20} />
          ),
        })}
      >
        <Tabs.Screen name="home" options={{ title: 'Home' }} />
        <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
        <Tabs.Screen name="streaks" options={{ title: 'Streaks' }} />
      </Tabs>

      <FloatingThemeToggle />
    </View>
  );
}

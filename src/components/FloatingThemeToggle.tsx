import { useTheme } from '@/theme';
import { useRef } from 'react';
import { Animated, Pressable, Text } from 'react-native';

export default function FloatingThemeToggle() {
  const { toggle, colors } = useTheme();
  const scale = useRef(new Animated.Value(1)).current;
  const onPressIn = () => Animated.spring(scale, { toValue: 0.98, useNativeDriver: true }).start();
  const onPressOut = () => Animated.spring(scale, { toValue: 1, useNativeDriver: true }).start();

  return (
    <Animated.View style={{ position: 'absolute', right: 16, top: 16, transform: [{ scale }] }}>
      <Pressable
        onPress={toggle}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        accessibilityRole="button"
        accessibilityLabel="Toggle theme"
        style={{ backgroundColor: colors.surfaceElev, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, shadowOpacity: 0.2, shadowRadius: 8 }}
        hitSlop={8}
      >
        <Text style={{ color: colors.text }}>☀️/🌙</Text>
      </Pressable>
    </Animated.View>
  );
}
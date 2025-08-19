import { useTheme } from '@/theme';
import { useRouter } from 'expo-router';
import { useRef } from 'react';
import { Animated, Pressable, StyleSheet } from 'react-native';

type Props = {
  label: string;
  onPress?: () => void;
  href?: string;
  variant?: 'primary' | 'ghost';
};

export default function Button({ label, onPress, href, variant = 'primary' }: Props) {
  const { colors, radius, spacing } = useTheme();
  const router = useRouter();
  const scale = useRef(new Animated.Value(1)).current;

  const handlePress = () => {
    if (onPress) onPress();
    if (href) router.push(href as any);
  };

  return (
    <Pressable
      onPress={handlePress}
      onPressIn={() => Animated.spring(scale, { toValue: 0.98, useNativeDriver: true }).start()}
      onPressOut={() => Animated.spring(scale, { toValue: 1, useNativeDriver: true }).start()}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: variant === 'primary' ? colors.primary : colors.surfaceElev,
          borderRadius: radius.md,
          opacity: pressed ? 0.9 : 1,
          paddingHorizontal: spacing(2),
          paddingVertical: spacing(1),
        },
      ]}
    >
      <Animated.Text style={{ color: variant === 'primary' ? '#fff' : colors.text, fontWeight: '600', transform: [{ scale }] }}>
        {label}
      </Animated.Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({ base: { alignSelf: 'flex-start' } });
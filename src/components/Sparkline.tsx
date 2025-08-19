import { useTheme } from '@/theme';
import { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';

export default function Sparkline({ points, height = 40 }: { points: number[]; height?: number }) {
  const { colors } = useTheme();
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(a, { toValue: 1, duration: 400, useNativeDriver: false }).start(); }, [points]);
  const max = Math.max(...points, 1);
  return (
    <View style={{ height, flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}>
      {points.map((p, i) => (
        <Animated.View key={i} style={{ width: 6, height: (p / max) * height, backgroundColor: colors.primary, opacity: a }} />
      ))}
    </View>
  );
}
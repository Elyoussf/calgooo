import { useTheme } from '@/theme';
import { useEffect, useRef } from 'react';
import { Animated } from 'react-native';

export default function Skeleton({ height = 16, width = '100%' as any }) {
  const { colors, radius } = useTheme();
  const a = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(a, { toValue: 1, duration: 800, useNativeDriver: true }),
      Animated.timing(a, { toValue: 0.4, duration: 800, useNativeDriver: true }),
    ])).start();
  }, []);
  return <Animated.View style={{ height, width, backgroundColor: colors.surfaceElev, borderRadius: radius.md, opacity: a }} />;
}
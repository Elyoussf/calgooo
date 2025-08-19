import { useTheme } from '@/theme';
import { useEffect, useRef } from 'react';
import { Animated, Text, View } from 'react-native';

export default function Toast({ message, visible }: { message: string; visible: boolean }) {
  const { colors, radius, spacing } = useTheme();
  const trans = useRef(new Animated.Value(-60)).current;
  useEffect(() => {
    Animated.timing(trans, { toValue: visible ? 0 : -60, duration: 220, useNativeDriver: true }).start();
  }, [visible]);
  return (
    <Animated.View style={{ position: 'absolute', top: 10, alignSelf: 'center', transform: [{ translateY: trans }], zIndex: 10 }}>
      <View style={{ backgroundColor: colors.surfaceElev, paddingHorizontal: spacing(2), paddingVertical: spacing(1), borderRadius: radius.md, borderWidth: 1, borderColor: colors.border }}>
        <Text style={{ color: colors.text }}>{message}</Text>
      </View>
    </Animated.View>
  );
}
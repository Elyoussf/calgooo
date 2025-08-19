import { useTheme } from '@/theme';
import { useRef } from 'react';
import { Animated, PanResponder, Pressable, Text, View } from 'react-native';

export default function SwipeableRow({ children, onDelete }: { children: React.ReactNode; onDelete: () => void }) {
  const x = useRef(new Animated.Value(0)).current;
  const { colors } = useTheme();
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 8,
      onPanResponderMove: Animated.event([null, { dx: x }], { useNativeDriver: false }),
      onPanResponderRelease: (_e, g) => {
        const to = g.dx < -80 ? -120 : 0;
        Animated.spring(x, { toValue: to, useNativeDriver: true }).start();
      },
    })
  ).current;

  return (
    <View style={{ overflow: 'hidden' }}>
      <View style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 120, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center' }}>
        <Pressable onPress={onDelete} accessibilityRole="button"><Text style={{ color: '#fff', fontWeight: '800' }}>Delete</Text></Pressable>
      </View>
      <Animated.View {...pan.panHandlers} style={{ transform: [{ translateX: x }] }}>
        {children}
      </Animated.View>
    </View>
  );
}
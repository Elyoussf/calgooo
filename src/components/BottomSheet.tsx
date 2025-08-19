import { useTheme } from '@/theme';
import React, { useEffect, useRef } from 'react';
import { Animated, Dimensions, PanResponder, Text, View } from 'react-native';

export default function BottomSheet({ title, children, initialSnap = 0.6 }: { title: string; children: React.ReactNode; initialSnap?: number }) {
  const { colors, radius } = useTheme();
  const H = Dimensions.get('window').height;
  const snapY = H * (1 - initialSnap);
  const transY = useRef(new Animated.Value(H)).current;

  useEffect(() => {
    Animated.timing(transY, { toValue: snapY, duration: 220, useNativeDriver: true }).start();
  }, []);

  const pan = PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dy) > 8,
    onPanResponderMove: Animated.event([null, { dy: transY }], { useNativeDriver: false }),
    onPanResponderRelease: (_e, g) => {
      const to = g.vy > 1 || g.dy > 120 ? H : snapY;
      Animated.timing(transY, { toValue: to, duration: 220, useNativeDriver: true }).start();
    },
  });

  return (
    <View style={{ flex: 1, backgroundColor: 'transparent' }}>
      <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#000', opacity: transY.interpolate({ inputRange: [snapY, H], outputRange: [0.35, 0] }) }} />
      <Animated.View
        {...pan.panHandlers}
        style={{ position: 'absolute', left: 0, right: 0, transform: [{ translateY: transY }], top: 0, height: H, backgroundColor: colors.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, borderWidth: 1, borderColor: colors.border }}
      >
        <View style={{ alignItems: 'center', paddingVertical: 8 }}>
          <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border }} />
        </View>
        <Text style={{ fontSize: 18, fontWeight: '700', color: '#9BA7B4', paddingHorizontal: 16, paddingBottom: 8 }}>{title}</Text>
        <View style={{ flex: 1 }}>{children}</View>
      </Animated.View>
    </View>
  );
}
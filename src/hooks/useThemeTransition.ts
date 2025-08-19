import { useRef } from 'react';
import { Animated } from 'react-native';

export function useThemeTransition() {
  const fade = useRef(new Animated.Value(1)).current;
  const play = () => {
    Animated.sequence([
      Animated.timing(fade, { toValue: 0, duration: 120, useNativeDriver: true }),
      Animated.timing(fade, { toValue: 1, duration: 120, useNativeDriver: true }),
    ]).start();
  };
  return { fade, play };
}
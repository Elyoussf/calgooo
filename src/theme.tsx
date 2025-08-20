// src/theme.tsx
import React, { createContext, useContext, useMemo, useState } from 'react';
import { Animated, Easing } from 'react-native';

const darkColors = {
  bg: '#0B0F14', surface: '#11161D', surfaceElev: '#151B23',
  text: '#F2F5F8', muted: '#9BA7B4', primary: '#4DA3FF', success: '#48D097', danger: '#FF6B6B', border: '#232B36'
};
const lightColors = {
  bg: '#FFFFFF', surface: '#FFFFFF', surfaceElev: '#F7F9FC',
  text: '#46484bff', muted: '#5C6A78', primary: '#1967D2', success: '#188038', danger: '#D93025', border: '#E3E8EF'
};

export type Theme = {
  isDark: boolean;
  colors: typeof darkColors;
  spacing: (n: number) => number;
  radius: { sm: number; md: number; lg: number };
  toggle: () => void;
};

const ThemeCtx = createContext<Theme | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [isDark, setIsDark] = useState(false);
  const [fade] = useState(() => new Animated.Value(1));

  const colors = isDark ? darkColors : lightColors;

  const toggle = () => {
    // Fade out, flip theme, fade in — all with RN Animated only
    Animated.timing(fade, {
      toValue: 0,
      duration: 150,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (!finished) return;
      setIsDark((v) => !v);
      Animated.timing(fade, {
        toValue: 1,
        duration: 150,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }).start();
    });
  };

  const value = useMemo<Theme>(() => ({
    isDark,
    colors: colors as any,
    spacing: (n: number) => n * 8,
    radius: { sm: 12, md: 16, lg: 20 },
    toggle,
  }), [isDark]); // colors derived from isDark

  return (
    <ThemeCtx.Provider value={value}>
      <Animated.View style={{ flex: 1, opacity: fade, backgroundColor: colors.bg }}>
        {children}
      </Animated.View>
    </ThemeCtx.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeCtx);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}

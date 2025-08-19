// src/components/MacroRings.tsx
import { useTheme } from '@/theme';
import { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

type Totals = { calories: number; protein: number; carbs: number; fat: number };
type Goals  = { calories: number; protein: number; carbs: number; fat: number };

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export default function MacroRings({ totals, goals }: { totals: Totals; goals: Goals }) {
  const { spacing } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: spacing(2),
      }}
    >
      <Ring label="Calories" value={totals.calories} goal={goals.calories} tone="primary" />
      <Ring label="Protein"  value={totals.protein}  goal={goals.protein}  tone="success" />
      <Ring label="Carbs"    value={totals.carbs}    goal={goals.carbs}    tone="primary" />
      <Ring label="Fat"      value={totals.fat}      goal={goals.fat}      tone="danger" />
    </View>
  );
}

function Ring({
  label,
  value,
  goal,
  tone = 'primary',
  size = 88,
  stroke = 10,
}: {
  label: string;
  value: number;
  goal: number;
  tone?: 'primary' | 'success' | 'danger';
  size?: number;
  stroke?: number;
}) {
  const { colors, spacing } = useTheme();

  const pctTarget = useMemo(
    () => Math.max(0, Math.min(1, value / Math.max(1, goal))),
    [value, goal]
  );

  // Use separate Animated.Values so we never mix drivers on the same node.
  const prog = useRef(new Animated.Value(pctTarget)).current; // JS driver only
  const pop  = useRef(new Animated.Value(1)).current;         // Native driver ok

  useEffect(() => {
    // Animate ring progress (must be JS-driven for strokeDashoffset)
    prog.stopAnimation();
    Animated.timing(prog, {
      toValue: pctTarget,
      duration: 700,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();

    // Subtle pop on number (native-driven)
    Animated.sequence([
      Animated.timing(pop, { toValue: 0.96, duration: 120, useNativeDriver: true }),
      Animated.spring(pop, { toValue: 1, useNativeDriver: true }),
    ]).start();
  }, [pctTarget, prog, pop]);

  // Geometry
  const d  = size;
  const cx = d / 2;
  const cy = d / 2;
  const r  = d / 2 - stroke / 2;   // keep stroke fully visible
  const C  = 2 * Math.PI * r;      // circumference

  const dashOffset = prog.interpolate({
    inputRange: [0, 1],
    outputRange: [C, 0],
  });

  // Gradient palette per tone
  const [c1, c2] =
    tone === 'success' ? [colors.success, '#7EE9BE'] :
    tone === 'danger'  ? [colors.danger,  '#FF8C8C'] :
                         [colors.primary, '#86C7FF'];

  const gradId = `${tone}-grad-${label}`;

  return (
    <View style={{ alignItems: 'center', width: d }}>
      {/* Fixed ring area */}
      <View style={{ width: d, height: d }}>
        <Svg width={d} height={d} accessible accessibilityRole="progressbar"
             accessibilityLabel={`${label} progress`} >
          <Defs>
            <LinearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={c1} />
              <Stop offset="1" stopColor={c2} />
            </LinearGradient>
          </Defs>

          {/* Track */}
          <Circle
            cx={cx}
            cy={cy}
            r={r}
            stroke={colors.surfaceElev}
            strokeWidth={stroke}
            strokeLinecap="round"
            fill="none"
          />

          {/* Progress (start at 12 o'clock) */}
          <AnimatedCircle
            cx={cx}
            cy={cy}
            r={r}
            stroke={`url(#${gradId})`}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${C} ${C}`}
            strokeDashoffset={dashOffset}
            fill="none"
            rotation="-90"
            originX={cx}
            originY={cy}
          />
        </Svg>

        {/* Centered value overlay */}
        <Animated.View
          style={[
            StyleSheet.absoluteFillObject,
            { alignItems: 'center', justifyContent: 'center', transform: [{ scale: pop }] },
          ]}
          pointerEvents="none"
        >
          <Text style={{ color: colors.text, fontWeight: '800' }}>
            {Math.round(value)}
          </Text>
        </Animated.View>
      </View>

      <Text style={{ color: colors.muted, marginTop: spacing(0.5), fontSize: 12 }}>
        {label}
      </Text>
    </View>
  );
}

import { useTheme } from '@/theme';
import { useEffect, useRef } from 'react';
import { Animated, Text, View } from 'react-native';

export default function MacroBars({ totals, goals }: { totals: any; goals: any }) {
  const { colors, spacing } = useTheme();
  const w = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(w, { toValue: 1, duration: 500, useNativeDriver: false }).start(); }, [totals]);

  const Row = ({ label, v, g }: any) => {
    const pct = Math.min(1, v / g);
    return (
      <View style={{ marginBottom: spacing(1) }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ color: '#9BA7B4' }}>{label}</Text>
          <Text style={{ color: '#9BA7B4' }}>{Math.round(v)} / {g}</Text>
        </View>
        <View style={{ height: 10, backgroundColor: colors.surfaceElev, borderRadius: 8, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
          <Animated.View style={{ height: '100%', width: `${pct * 100}%`, backgroundColor: colors.primary }} />
        </View>
      </View>
    );
  };

  return (
    <View style={{ marginBottom: spacing(2) }}>
      <Row label="Protein" v={totals.protein} g={goals.protein} />
      <Row label="Carbs" v={totals.carbs} g={goals.carbs} />
      <Row label="Fat" v={totals.fat} g={goals.fat} />
    </View>
  );
}
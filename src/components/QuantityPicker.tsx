import { useTheme } from '@/theme';
import { Pressable, Text, View } from 'react-native';

export default function QuantityPicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const { colors, radius } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Pressable onPress={() => onChange(Math.max(0, value - 1))} accessibilityRole="button"><Text style={{ color: colors.primary }}>-</Text></Pressable>
      <View style={{ backgroundColor: colors.surfaceElev, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.md }}>
        <Text style={{ color: colors.text }}>{value}</Text>
      </View>
      <Pressable onPress={() => onChange(value + 1)} accessibilityRole="button"><Text style={{ color: colors.primary }}>+</Text></Pressable>
    </View>
  );
}
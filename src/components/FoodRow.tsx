import { useTheme } from '@/theme';
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

type Props = {
  food?: any;
  entry?: any;
  showAdd?: boolean;
  onRemove?: () => void;
};

export default function FoodRow({ food, entry, showAdd, onRemove }: Props) {
  const { colors, spacing } = useTheme();
  const f = food || entry?.food;
  const qty = entry?.servings ?? 1;
  return (
    <View style={{ paddingVertical: spacing(1), borderBottomWidth: 1, borderColor: colors.border, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <View>
        <Text style={{ color: colors.text, fontWeight: '600' }}>{f.name}</Text>
        <Text style={{ color: colors.muted, fontSize: 12 }}>{Math.round(f.calories)} kcal • P{f.protein} C{f.carbs} F{f.fat}</Text>
      </View>
      {showAdd ? (
        <Pressable accessibilityRole="button" onPress={() => router.back()}>
          <Text style={{ color: colors.primary, fontWeight: '700' }}>Add</Text>
        </Pressable>
      ) : (
        <Pressable accessibilityRole="button" onPress={onRemove}>
          <Text style={{ color: colors.danger, fontWeight: '700' }}>Remove</Text>
        </Pressable>
      )}
    </View>
  );
}
import { useMeals } from '@/hooks/useMeals';
import { useTheme } from '@/theme';
import { Text, View } from 'react-native';
import Button from './Button';
import Card from './Card';
import FoodRow from './FoodRow';

export default function MealList() {
  const { colors, spacing } = useTheme();
  const { today, removeEntry } = useMeals();
  const groups = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'] as const;

  return (
    <View>
      {groups.map((g) => (
        <Card key={g} title={g}>
          <Button label="Add" href="/modals/add-food" variant="ghost" />
          <View style={{ marginTop: spacing(1) }}>
            {today.entries.filter((e) => e.meal === g).map((e) => (
              <FoodRow key={e.id} entry={e} onRemove={() => removeEntry(e.id)} />
            ))}
            {today.entries.filter((e) => e.meal === g).length === 0 && (
              <Text style={{ color: colors.muted }}>No items yet.</Text>
            )}
          </View>
        </Card>
      ))}
    </View>
  );
}
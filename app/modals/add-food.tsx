import BottomSheet from '@/components/BottomSheet';
import FoodRow from '@/components/FoodRow';
import SearchBar from '@/components/SearchBar';
import { useFakeSearch } from '@/hooks/useFakeSearch';
import { useTheme } from '@/theme';
import { ScrollView, View } from 'react-native';

export default function AddFoodModal() {
  const { colors, spacing } = useTheme();
  const { query, setQuery, results } = useFakeSearch();

  return (
    <BottomSheet title="Add Food" initialSnap={0.8}>
      <View style={{ padding: spacing(2) }}>
        <SearchBar value={query} onChangeText={setQuery} placeholder="Search foods" />
      </View>
      <ScrollView style={{ flex: 1, backgroundColor: colors.surface }}>
        {results.map((f) => (
          <FoodRow key={f.id} food={f} showAdd />
        ))}
      </ScrollView>
    </BottomSheet>
  );
}
import BottomSheet from '@/components/BottomSheet';
import Button from '@/components/Button';
import { useFakeSearch } from '@/hooks/useFakeSearch';
import { Text, View } from 'react-native';

export default function PhotoParse() {
  const { results } = useFakeSearch('salad');
  return (
    <BottomSheet title="Photo Parse (Mock)" initialSnap={0.7}>
      <View style={{ padding: 16, gap: 12 }}>
        <Text>OCR suggestion (mock):</Text>
        {results.slice(0, 3).map((r) => (
          <Button key={r.id} label={`Add ${r.name}`} href="/modals/add-food" variant="ghost" />
        ))}
      </View>
    </BottomSheet>
  );
}
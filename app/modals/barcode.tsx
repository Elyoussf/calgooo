import BottomSheet from '@/components/BottomSheet';
import Button from '@/components/Button';
import { useFakeSearch } from '@/hooks/useFakeSearch';
import { Text, View } from 'react-native';

export default function Barcode() {
  const { results } = useFakeSearch('protein');
  return (
    <BottomSheet title="Scan Barcode (Mock)" initialSnap={0.7}>
      <View style={{ padding: 16, gap: 12 }}>
        <Text accessibilityRole="text">Pretend camera here. Returning a suggested item:</Text>
        <Button label={`Add ${results[0].name}`} href={`/modals/add-food`} />
      </View>
    </BottomSheet>
  );
}